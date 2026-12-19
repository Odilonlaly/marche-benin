
document.addEventListener("DOMContentLoaded", async () => {
    const form = document.getElementById("form-producteur");
    const message = document.getElementById("form-message");
    const bouton = document.getElementById("soumettre-btn");

    const afficherMessage = (texte, succes = false) => {
        message.textContent = texte;
        message.style.color = succes ? "#176b3a" : "#c62828";
    };

    // Vérifier la connexion
    const { data: { user }, error: authError } =
        await supabaseClient.auth.getUser();

    if (authError || !user) {
        window.location.href = "connexion.html";
        return;
    }

    // Charger les informations du profil
    const { data: profil, error: profilError } = await supabaseClient
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .single();

    if (profilError) {
        afficherMessage("Impossible de charger votre profil.");
        bouton.disabled = true;
        return;
    }

    document.getElementById("nom").value = profil.full_name || "";
    document.getElementById("telephone").value = profil.phone || "";

    // Vérifier si une demande existe déjà pour ce compte
    const { data: demandeExistante, error: demandeError } =
        await supabaseClient
            .from("verification_requests")
            .select("id, domain, status")
            .eq("user_id", user.id)
            .maybeSingle();

    if (demandeError) {
        afficherMessage("Impossible de vérifier vos demandes existantes.");
        bouton.disabled = true;
        return;
    }

    if (demandeExistante) {
        const domaines = {
            producteur: "producteur",
            commercant: "commerçant",
            acheteur: "acheteur",
            conducteur: "conducteur"
        };

        const statuts = {
            verified: "validée",
            pending: "en attente de vérification",
            rejected: "rejetée"
        };

        afficherMessage(
            `Une demande existe déjà pour le domaine ${domaines[demandeExistante.domain] || demandeExistante.domain}. Statut : ${statuts[demandeExistante.status] || demandeExistante.status}. Consultez votre profil.`
        );

        bouton.disabled = true;
        return;
    }

    // Soumission du formulaire
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        afficherMessage("");

        const departement = document.getElementById("departement").value;
        const commune = document.getElementById("commune").value.trim();
        const arrondissement = document.getElementById("arrondissement").value.trim();
        const village = document.getElementById("village").value.trim();
        const cipNumber = document.getElementById("cip").value.trim();
        const fichier = document.getElementById("document-cip").files[0];

        if (!fichier) {
            afficherMessage("Veuillez sélectionner votre document CIP.");
            return;
        }

        const formatsAutorises = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!formatsAutorises.includes(fichier.type)) {
            afficherMessage("Format refusé. Utilisez JPG, PNG ou WEBP.");
            return;
        }

        if (fichier.size > 5 * 1024 * 1024) {
            afficherMessage("Votre document dépasse la limite de 5 Mo.");
            return;
        }

        if (!departement || !commune || !arrondissement || !village || !cipNumber) {
            afficherMessage("Veuillez remplir tous les champs obligatoires.");
            return;
        }

        bouton.disabled = true;
        bouton.textContent = "Envoi en cours...";

        let cheminDocument = null;

        try {
            // Créer un chemin privé propre à l'utilisateur
            const extensions = {
                "image/jpeg": "jpg",
                "image/png": "png",
                "image/webp": "webp"
            };

            const nomFichier =
                `${Date.now()}-${Math.random().toString(36).slice(2)}.${extensions[fichier.type]}`;

            cheminDocument = `${user.id}/${nomFichier}`;

            // Envoyer le document CIP dans le bucket privé
            const { error: uploadError } = await supabaseClient.storage
                .from("verification-documents")
                .upload(cheminDocument, fichier, {
                    cacheControl: "3600",
                    upsert: false,
                    contentType: fichier.type
                });

            if (uploadError) {
                throw uploadError;
            }

            // Enregistrer la demande de vérification
            const { error: insertionError } = await supabaseClient
                .from("verification_requests")
                .insert({
                    user_id: user.id,
                    domain: "producteur",
                    departement: departement,
                    commune: commune,
                    arrondissement: arrondissement,
                    village: village,
                    cip_number: cipNumber,
                    cip_document_path: cheminDocument
                });

            if (insertionError) {
                throw insertionError;
            }

            afficherMessage(
                "Votre dossier producteur a été envoyé avec succès. Votre accès producteur est activé automatiquement !",
                true
            );

            form.reset();

            // Conserver les informations personnelles affichées
            document.getElementById("nom").value = profil.full_name || "";
            document.getElementById("telephone").value = profil.phone || "";

            bouton.textContent = "Demande envoyée";

            setTimeout(() => {
                window.location.href = "profil.html";
            }, 2500);

        } catch (error) {
            console.error("Erreur de vérification producteur :", error);

            // Supprimer le fichier si l'enregistrement de la demande échoue
            if (cheminDocument) {
                await supabaseClient.storage
                    .from("verification-documents")
                    .remove([cheminDocument]);
            }

            afficherMessage(
                error.message || "Une erreur est survenue pendant l'envoi."
            );

            bouton.disabled = false;
            bouton.textContent = "Soumettre ma demande";
        }
    });
});
