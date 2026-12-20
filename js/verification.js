
document.addEventListener("DOMContentLoaded", async () => {

    const client = supabaseClient;

    if (!client) {
        alert("Erreur de connexion à Supabase.");
        return;
    }

    // =====================================
    // IDENTIFIER LA PAGE ET LE DOMAINE
    // =====================================

    const formulaires = {
        "form-producteur": "producteur",
        "form-verification-acheteur": "acheteur",
        "form-verification-commercant": "commercant",
        "form-verification-conducteur": "conducteur"
    };

    const formulaire = Object.keys(formulaires)
        .map(id => document.getElementById(id))
        .find(element => element !== null);

    if (!formulaire) {
        console.error("Formulaire de vérification introuvable.");
        return;
    }

    const domaine = formulaires[formulaire.id];

    const message = document.getElementById(
        domaine === "producteur" ? "form-message" : "message-verification"
    );

    const bouton = document.getElementById(
        domaine === "producteur" ? "soumettre-btn" : "valider-verification"
    );

    // =====================================
    // UTILITAIRES
    // =====================================

    function afficherMessage(texte, type = "erreur") {
        if (!message) {
            alert(texte);
            return;
        }

        message.textContent = texte;
        message.style.color =
            type === "succes" ? "#238447" : "#d93025";
    }

    function valeur(id) {
        return document.getElementById(id)?.value.trim() || "";
    }

    function fichier(id) {
        return document.getElementById(id)?.files?.[0] || null;
    }

    function validerFichier(file) {
        if (!file) return "Veuillez sélectionner le document demandé.";

        const formats = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!formats.includes(file.type)) {
            return "Format incorrect. Utilisez JPG, PNG ou WEBP.";
        }

        if (file.size > 5 * 1024 * 1024) {
            return "Le fichier ne doit pas dépasser 5 Mo.";
        }

        return null;
    }

    // =====================================
    // VÉRIFIER LA CONNEXION
    // =====================================

    const { data: { user }, error: erreurConnexion } =
        await client.auth.getUser();

    if (erreurConnexion || !user) {
        window.location.href = "connexion.html";
        return;
    }

    // =====================================
    // PRÉPARER LES CHAMPS
    // =====================================

    let cip;
    let departement;
    let commune;
    let arrondissement;
    let village;
    let documentCip;

    if (domaine === "producteur") {
        cip = valeur("cip");
        departement = valeur("departement");
        commune = valeur("commune");
        arrondissement = valeur("arrondissement");
        village = valeur("village");
        documentCip = fichier("document-cip");
    } else {
        cip = valeur("cip-number");
        departement = valeur("departement");
        commune = valeur("commune");
        arrondissement = valeur("arrondissement");
        village = valeur("village");
        documentCip = fichier("cip-document");
    }

    // =====================================
    // ENVOYER UN DOCUMENT DANS SUPABASE
    // =====================================

    async function envoyerDocument(file, nomDocument) {

        const extension = file.name.split(".").pop().toLowerCase();

        const chemin =
            `${user.id}/${Date.now()}-${nomDocument}.${extension}`;

        const { error } = await client.storage
            .from("verification-documents")
            .upload(chemin, file, {
                contentType: file.type,
                upsert: false
            });

        if (error) {
            throw error;
        }

        return chemin;
    }

    // =====================================
    // SOUMISSION DU FORMULAIRE
    // =====================================

    formulaire.addEventListener("submit", async evenement => {

        evenement.preventDefault();

        if (bouton) {
            bouton.disabled = true;
            bouton.textContent = "Envoi en cours...";
        }

        try {

            // Vérifier les informations obligatoires

            if (
                !cip ||
                !departement ||
                !commune ||
                !arrondissement ||
                !village
            ) {
                throw new Error("Veuillez remplir toutes les informations obligatoires.");
            }

            const erreurCip = validerFichier(documentCip);

            if (erreurCip) {
                throw new Error(erreurCip);
            }

            // Champs propres au commerçant

            let nomCommerce = "";
            let descriptionCommerce = "";

            if (domaine === "commercant") {
                nomCommerce = valeur("nom-commerce");
                descriptionCommerce = valeur("description-commerce");

                if (!nomCommerce) {
                    throw new Error("Veuillez renseigner le nom de votre commerce.");
                }
            }

            // Champs propres au conducteur

            let typeVehicule = "";
            let immatriculation = "";
            let numeroPermis = "";
            let categoriePermis = "";
            let documentPermis = null;

            if (domaine === "conducteur") {

                typeVehicule = valeur("type-vehicule");
                immatriculation = valeur("immatriculation");
                numeroPermis = valeur("permis-number");
                categoriePermis = valeur("permis-category");
                documentPermis = fichier("permis-document");

                if (
                    !typeVehicule ||
                    !immatriculation ||
                    !numeroPermis ||
                    !categoriePermis
                ) {
                    throw new Error("Veuillez compléter les informations du véhicule et du permis.");
                }

                const erreurPermis = validerFichier(documentPermis);

                if (erreurPermis) {
                    throw new Error("Document du permis : " + erreurPermis);
                }
            }

            // Vérifier si une demande existe déjà

            const { data: demandeExistante, error: erreurRecherche } =
                await client
                    .from("verification_requests")
                    .select("id, domain, status")
                    .eq("user_id", user.id)
                    .maybeSingle();

            if (erreurRecherche) {
                throw erreurRecherche;
            }

            if (
                demandeExistante &&
                demandeExistante.domain !== domaine
            ) {
                throw new Error(
                    "Un domaine est déjà associé à ce compte. Vous ne pouvez pas le modifier."
                );
            }

            // Envoyer les documents

            const cheminCip = await envoyerDocument(
                documentCip,
                "cip"
            );

            let cheminPermis = null;

            if (documentPermis) {
                cheminPermis = await envoyerDocument(
                    documentPermis,
                    "permis"
                );
            }

            // Définir le statut

            let statut = (
                domaine === "producteur" ||
                domaine === "acheteur"
            ) ? "verified" : "pending";

            // Ne pas annuler une validation administrative déjà accordée

            if (
                demandeExistante &&
                demandeExistante.status === "verified"
            ) {
                statut = "verified";
            }

            // Préparer les données Supabase

            const donnees = {
                user_id: user.id,
                domain: domaine,
                cip_number: cip,
                departement: departement,
                commune: commune,
                arrondissement: arrondissement,
                village: village,
                cip_document_path: cheminCip,
                permit_document_path: cheminPermis,
                vehicle_type: typeVehicule || null,
                vehicle_registration: immatriculation || null,
                permit_number: numeroPermis || null,
                permit_category: categoriePermis || null,
                status: statut
            };

            // Enregistrer ou actualiser la demande

            let resultat;

            if (demandeExistante) {

                resultat = await client
                    .from("verification_requests")
                    .update(donnees)
                    .eq("id", demandeExistante.id)
                    .select()
                    .single();

            } else {

                resultat = await client
                    .from("verification_requests")
                    .insert(donnees)
                    .select()
                    .single();
            }

            if (resultat.error) {
                throw resultat.error;
            }

            // =====================================
            // PROFIL PRODUCTEUR OU COMMERÇANT
            // =====================================

            if (
                domaine === "producteur" ||
                domaine === "commercant"
            ) {

                const profilVendeur = {
                    id: user.id,
                    seller_type: domaine,
                    business_name: nomCommerce || null,
                    description: descriptionCommerce || null,
                    departement: departement,
                    commune: commune,
                    arrondissement: arrondissement,
                    village: village,
                    verification_status: statut
                };

                const { error: erreurVendeur } = await client
                    .from("seller_profiles")
                    .upsert(profilVendeur, {
                        onConflict: "id"
                    });

                if (erreurVendeur) {
                    throw erreurVendeur;
                }
            }

            // =====================================
            // CONFIRMATION
            // =====================================

            if (statut === "verified") {

                afficherMessage(
                    "Votre compte est vérifié avec succès ! Vous allez accéder à votre espace.",
                    "succes"
                );

                if (bouton) {
                    bouton.textContent = "Vérification réussie";
                }

                const destinations = {
                    producteur: "tableau-producteur.html",
                    acheteur: "tableau-acheteur.html"
                };

                setTimeout(() => {
                    window.location.href = destinations[domaine];
                }, 2000);

            } else {

                afficherMessage(
                    "Votre demande a bien été envoyée. Elle sera examinée par l'administrateur. Vous pourrez consulter son statut depuis votre profil.",
                    "succes"
                );

                if (bouton) {
                    bouton.textContent = "Demande envoyée";
                }
            }

        } catch (erreur) {

            console.error("Erreur de vérification :", erreur);

            afficherMessage(
                erreur.message || "Une erreur est survenue. Veuillez réessayer."
            );

            if (bouton) {
                bouton.disabled = false;
                bouton.textContent = "Réessayer";
            }

        }

    });

});
