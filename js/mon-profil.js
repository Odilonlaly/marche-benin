
document.addEventListener("DOMContentLoaded", () => {
    initialiserMonProfil();
});

async function initialiserMonProfil() {
    const form = document.getElementById("mon-profil-form");
    const message = document.getElementById("profil-message");
    const bouton = document.getElementById("enregistrer-btn");
    const photoInput = document.getElementById("photo-input");
    const photoPreview = document.getElementById("photo-preview");
    const photoDefaut = document.getElementById("photo-defaut");

    let utilisateur = null;
    let demandeVerification = null;
    let fichierPhoto = null;

    function afficherMessage(texte, type = "erreur") {
        message.textContent = texte;
        message.className = `profil-message ${type}`;
    }

    function afficherPhoto(url) {
        if (url) {
            photoPreview.src = url;
            photoPreview.hidden = false;
            photoDefaut.style.display = "none";
        } else {
            photoPreview.hidden = true;
            photoPreview.removeAttribute("src");
            photoDefaut.style.display = "flex";
        }
    }

    function afficherDomaine(domaine, statut) {
        const domaines = {
            producteur: "Producteur",
            commercant: "Commerçant",
            acheteur: "Acheteur",
            conducteur: "Conducteur"
        };

        const statuts = {
            verified: "Vérifié",
            pending: "En attente",
            rejected: "Refusé"
        };

        document.getElementById("domaine-actuel").textContent =
            domaines[domaine] || domaine || "Non défini";

        document.getElementById("statut-domaine").textContent =
            statuts[statut] || statut || "Non défini";
    }

    try {
        // Vérifier la connexion
        const { data: authData, error: authError } =
            await supabaseClient.auth.getUser();

        if (authError || !authData.user) {
            window.location.href = "connexion.html";
            return;
        }

        utilisateur = authData.user;

        // Charger le profil personnel
        const { data: profil, error: profilError } =
            await supabaseClient
                .from("profiles")
                .select("full_name, phone, avatar_url")
                .eq("id", utilisateur.id)
                .single();

        if (profilError) throw profilError;

        document.getElementById("nom-complet").value =
            profil.full_name || "";

        document.getElementById("telephone").value =
            profil.phone || "";

        document.getElementById("email").value =
            utilisateur.email || "";

        afficherPhoto(profil.avatar_url);

        // Charger le domaine et la localisation de vérification
        const { data: demande, error: demandeError } =
            await supabaseClient
                .from("verification_requests")
                .select("domain, status, departement, commune, arrondissement, village")
                .eq("user_id", utilisateur.id)
                .maybeSingle();

        if (demandeError) throw demandeError;

        demandeVerification = demande;

        if (!demande) {
            throw new Error(
                "Aucune demande de vérification n'a été trouvée pour ce compte."
            );
        }

        afficherDomaine(demande.domain, demande.status);

        // Charger le profil vendeur s'il existe
        const { data: profilVendeur, error: vendeurError } =
            await supabaseClient
                .from("seller_profiles")
                .select("departement, commune, arrondissement, village")
                .eq("id", utilisateur.id)
                .maybeSingle();

        if (vendeurError) throw vendeurError;

        // Priorité aux informations du profil vendeur
        const localisation = profilVendeur || demande;

        document.getElementById("departement").value =
            localisation.departement || "";

        document.getElementById("commune").value =
            localisation.commune || "";

        document.getElementById("arrondissement").value =
            localisation.arrondissement || "";

        document.getElementById("village").value =
            localisation.village || "";

    } catch (error) {
        console.error("Erreur de chargement :", error);
        afficherMessage(
            error.message || "Impossible de charger les informations du profil."
        );
        bouton.disabled = true;
        return;
    }

    // Prévisualiser une nouvelle photo
    photoInput.addEventListener("change", () => {
        const fichier = photoInput.files[0];

        if (!fichier) return;

        const formatsAutorises = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!formatsAutorises.includes(fichier.type)) {
            afficherMessage("Format non accepté. Choisis une image JPG, PNG ou WEBP.");
            photoInput.value = "";
            fichierPhoto = null;
            return;
        }

        if (fichier.size > 5 * 1024 * 1024) {
            afficherMessage("La photo ne doit pas dépasser 5 Mo.");
            photoInput.value = "";
            fichierPhoto = null;
            return;
        }

        fichierPhoto = fichier;
        afficherPhoto(URL.createObjectURL(fichier));
        afficherMessage("Nouvelle photo sélectionnée. N'oublie pas d'enregistrer.", "succes");
    });

    // Enregistrer les modifications
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        bouton.disabled = true;
        bouton.textContent = "Enregistrement...";
        message.textContent = "";

        try {
            const nomComplet =
                document.getElementById("nom-complet").value.trim();

            const telephone =
                document.getElementById("telephone").value.trim();

            const departement =
                document.getElementById("departement").value.trim();

            const commune =
                document.getElementById("commune").value.trim();

            const arrondissement =
                document.getElementById("arrondissement").value.trim();

            const village =
                document.getElementById("village").value.trim();

            if (!nomComplet || !telephone || !departement ||
                !commune || !arrondissement || !village) {
                throw new Error("Tous les champs obligatoires doivent être remplis.");
            }

            let nouvellePhotoUrl = null;

            // Envoyer la nouvelle photo si l'utilisateur en a choisi une
            if (fichierPhoto) {
                const extension = fichierPhoto.name.split(".").pop().toLowerCase();
                const nomFichier =
                    `${utilisateur.id}/${Date.now()}.${extension}`;

                const { error: uploadError } = await supabaseClient.storage
                    .from("profile-photos")
                    .upload(nomFichier, fichierPhoto, {
                        contentType: fichierPhoto.type,
                        upsert: false
                    });

                if (uploadError) throw uploadError;

                const { data: urlData } = supabaseClient.storage
                    .from("profile-photos")
                    .getPublicUrl(nomFichier);

                nouvellePhotoUrl = urlData.publicUrl;
            }

            // Modifier les informations personnelles
            const modificationsProfil = {
                full_name: nomComplet,
                phone: telephone,
                updated_at: new Date().toISOString()
            };

            if (nouvellePhotoUrl) {
                modificationsProfil.avatar_url = nouvellePhotoUrl;
            }

            const { error: updateProfilError } = await supabaseClient
                .from("profiles")
                .update(modificationsProfil)
                .eq("id", utilisateur.id);

            if (updateProfilError) throw updateProfilError;

            // Préparer la nouvelle localisation
            const nouvelleLocalisation = {
                departement,
                commune,
                arrondissement,
                village,
                updated_at: new Date().toISOString()
            };

            // Mettre à jour la demande de vérification
            const { error: updateDemandeError } = await supabaseClient
                .from("verification_requests")
                .update(nouvelleLocalisation)
                .eq("user_id", utilisateur.id);

            if (updateDemandeError) throw updateDemandeError;

            // Mettre à jour le profil vendeur s'il existe
            const { data: vendeurExistant, error: vendeurRechercheError } =
                await supabaseClient
                    .from("seller_profiles")
                    .select("id")
                    .eq("id", utilisateur.id)
                    .maybeSingle();

            if (vendeurRechercheError) throw vendeurRechercheError;

            if (vendeurExistant) {
                const { error: updateVendeurError } = await supabaseClient
                    .from("seller_profiles")
                    .update(nouvelleLocalisation)
                    .eq("id", utilisateur.id);

                if (updateVendeurError) throw updateVendeurError;
            }

            afficherMessage(
                "Ton profil a été mis à jour avec succès !",
                "succes"
            );

            if (nouvellePhotoUrl) {
                afficherPhoto(nouvellePhotoUrl);
                fichierPhoto = null;
                photoInput.value = "";
            }

        } catch (error) {
            console.error("Erreur d'enregistrement :", error);

            afficherMessage(
                error.message || "Une erreur est survenue pendant l'enregistrement."
            );

        } finally {
            bouton.disabled = false;
            bouton.textContent = "Enregistrer les modifications";
        }
    });
}
