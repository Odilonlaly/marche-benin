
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


// 4. CHARGER LES DEMANDES DE VÉRIFICATION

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

    // Vérifier si aucune demande n'existe

    if (demandes.length === 0) {

        zone.textContent = "Aucune demande de vérification pour le moment.";

        return;
    }

    // Afficher les demandes

    zone.replaceChildren();

    demandes.forEach(demande => {

        const carte = document.createElement("article");

        carte.className = "demande-card";

        // Statut de la demande

        let statut = "Inconnu";

        if (demande.status === "pending") {
            statut = "En attente";
        } else if (demande.status === "verified") {
            statut = "Acceptée";
        } else if (demande.status === "rejected") {
            statut = "Rejetée";
        }

        // Titre

        const titre = document.createElement("h3");

        titre.textContent = statut + " - " + demande.domain;

        carte.appendChild(titre);

        // Informations générales

        ajouterInformation(carte, "Identifiant utilisateur", demande.user_id);

        ajouterInformation(carte, "Département", demande.departement);

        ajouterInformation(carte, "Commune", demande.commune);

        ajouterInformation(carte, "Arrondissement", demande.arrondissement);

        ajouterInformation(carte, "Type de véhicule", demande.vehicle_type);

        ajouterInformation(carte, "Immatriculation", demande.vehicle_registration);

        ajouterInformation(carte, "Numéro du permis", demande.permit_number);

        ajouterInformation(carte, "Catégorie du permis", demande.permit_category);

        ajouterInformation(carte, "Commentaire administrateur", demande.admin_comment);

        ajouterInformation(
            carte,
            "Date de soumission",
            demande.created_at
                ? new Date(demande.created_at).toLocaleString("fr-FR")
                : "Non renseignée"
        );

        zone.appendChild(carte);

    });

    console.log("Demandes chargées :", demandes.length);
}


// 5. INITIALISATION DE L'ESPACE ADMINISTRATEUR

document.addEventListener("DOMContentLoaded", async () => {

    const accesAutorise = await verifierAccesAdmin();

    if (!accesAutorise) {
        return;
    }

    // Bouton de déconnexion

    const boutonDeconnexion =
        document.getElementById("deconnexion-btn");

    if (boutonDeconnexion) {

        boutonDeconnexion.addEventListener(
            "click",
            deconnexionAdmin
        );

    }

    // Charger les demandes

    await chargerDemandes();

});
