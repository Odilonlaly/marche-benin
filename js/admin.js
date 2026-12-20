
/* ==========================================
   MARCHÉ BÉNIN - ADMINISTRATION
========================================== */

// 1. VÉRIFIER L'ACCÈS ADMINISTRATEUR

async function verifierAccesAdmin() {

    const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.href = "connexion.html";
        return false;
    }

    const { data: estAdmin, error: adminError } =
        await supabaseClient.rpc("is_market_admin");

    if (adminError) {
        console.error("Erreur de vérification admin :", adminError);
        alert("Impossible de vérifier les droits administrateur.");
        window.location.href = "../index.html";
        return false;
    }

    if (estAdmin !== true) {
        alert("Accès réservé à l'administrateur de MARCHÉ BÉNIN.");
        window.location.href = "../index.html";
        return false;
    }

    console.log("Accès administrateur autorisé.");

    return true;
}


// 2. DÉCONNEXION ADMINISTRATEUR

async function deconnexionAdmin() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        console.error("Erreur de déconnexion :", error);
        alert("Erreur lors de la déconnexion.");
        return;
    }

    window.location.href = "connexion.html";
}


// 3. AFFICHER UNE INFORMATION EN TOUTE SÉCURITÉ

function ajouterInformation(carte, titre, valeur) {

    const ligne = document.createElement("p");
    const etiquette = document.createElement("strong");

    etiquette.textContent = titre + " : ";

    ligne.appendChild(etiquette);

    ligne.appendChild(
        document.createTextNode(
            valeur !== null && valeur !== undefined && valeur !== ""
                ? String(valeur)
                : "Non renseigné"
        )
    );

    carte.appendChild(ligne);
}


// 4. AFFICHER LES DOCUMENTS JUSTIFICATIFS

async function afficherDocument(carte, titre, chemin) {

    const section = document.createElement("div");
    section.className = "document-verification";

    const titreDocument = document.createElement("h4");
    titreDocument.textContent = titre;

    section.appendChild(titreDocument);

    if (!chemin) {
        const absence = document.createElement("p");
        absence.textContent = "Aucun document fourni.";
        section.appendChild(absence);
        carte.appendChild(section);
        return;
    }

    const chargement = document.createElement("p");
    chargement.textContent = "Chargement du document...";

    section.appendChild(chargement);
    carte.appendChild(section);

    // Récupérer une URL temporaire sécurisée
    const { data, error } = await supabaseClient
        .storage
        .from("verification-documents")
        .createSignedUrl(chemin, 3600);

    chargement.remove();

    if (error || !data?.signedUrl) {

        console.error("Erreur de récupération du document :", error);

        const erreur = document.createElement("p");
        erreur.textContent =
            "Impossible d'afficher ce document. Vérifiez les autorisations Storage.";

        section.appendChild(erreur);
        return;
    }

    const lien = document.createElement("a");

    lien.href = data.signedUrl;
    lien.target = "_blank";
    lien.rel = "noopener noreferrer";
    lien.textContent = "Ouvrir le document en grand";

    const image = document.createElement("img");

    image.src = data.signedUrl;
    image.alt = titre;
    image.className = "admin-document-image";
    image.loading = "lazy";

    image.onerror = () => {
        image.remove();
        lien.textContent = "Ouvrir le document";
    };

    section.appendChild(image);
    section.appendChild(lien);
}


// 5. CHARGER LES DEMANDES DE VÉRIFICATION

async function chargerDemandes() {

    const zone = document.getElementById("liste-demandes");

    zone.textContent = "Chargement des demandes...";

    const { data, error } = await supabaseClient
        .from("verification_requests")
        .select(`
            id,
            user_id,
            domain,
            departement,
            commune,
            arrondissement,
            cip_document_path,
            permit_document_path,
            vehicle_type,
            vehicle_registration,
            permit_number,
            permit_category,
            status,
            admin_comment,
            created_at
        `)
        .order("created_at", { ascending: false });

    if (error) {

        console.error("Erreur de chargement :", error);

        zone.textContent =
            "Impossible de charger les demandes. Vérifiez les autorisations Supabase.";

        return;
    }

    const demandes = data || [];

    // Compter les demandes en attente

    const demandesEnAttente =
        demandes.filter(demande => demande.status === "pending").length;

    document.getElementById("demandes-attente").textContent =
        demandesEnAttente;

    zone.replaceChildren();

    if (demandes.length === 0) {

        zone.textContent =
            "Aucune demande de vérification pour le moment.";

        return;
    }

    // Afficher toutes les demandes, même celles déjà validées

    for (const demande of demandes) {

        const carte = document.createElement("article");
        carte.className = "demande-card";

        // Statut

        let statut = "Inconnu";

        if (demande.status === "pending") {
            statut = "En attente";
        } else if (demande.status === "verified") {
            statut = "Validée";
        } else if (demande.status === "rejected") {
            statut = "Rejetée";
        }

        const titre = document.createElement("h3");
        titre.textContent = statut + " - " + demande.domain;

        carte.appendChild(titre);

        // Informations générales

        ajouterInformation(carte, "Identifiant utilisateur", demande.user_id);
        ajouterInformation(carte, "Département", demande.departement);
        ajouterInformation(carte, "Commune", demande.commune);
        ajouterInformation(carte, "Arrondissement", demande.arrondissement);

        // Informations conducteur

        if (demande.domain === "conducteur") {

            ajouterInformation(carte, "Type de véhicule", demande.vehicle_type);

            ajouterInformation(
                carte,
                "Immatriculation",
                demande.vehicle_registration
            );

            ajouterInformation(
                carte,
                "Numéro du permis",
                demande.permit_number
            );

            ajouterInformation(
                carte,
                "Catégorie du permis",
                demande.permit_category
            );

            // Documents du conducteur

            await afficherDocument(
                carte,
                "Carte CIP",
                demande.cip_document_path
            );

            await afficherDocument(
                carte,
                "Permis de conduire",
                demande.permit_document_path
            );
        }

        ajouterInformation(
            carte,
            "Commentaire administrateur",
            demande.admin_comment
        );

        ajouterInformation(
            carte,
            "Date de soumission",
            demande.created_at
                ? new Date(demande.created_at).toLocaleString("fr-FR")
                : "Non renseignée"
        );

        zone.appendChild(carte);
    }

    console.log("Demandes chargées :", demandes.length);
}


// 6. INITIALISATION DE L'ESPACE ADMINISTRATEUR

document.addEventListener("DOMContentLoaded", async () => {

    const accesAutorise = await verifierAccesAdmin();

    if (!accesAutorise) {
        return;
    }

    const boutonDeconnexion =
        document.getElementById("deconnexion-btn");

    if (boutonDeconnexion) {
        boutonDeconnexion.addEventListener(
            "click",
            deconnexionAdmin
        );
    }

    await chargerDemandes();

});
