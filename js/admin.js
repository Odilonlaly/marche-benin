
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

    if (adminError || estAdmin !== true) {
        alert("Accès réservé à l'administrateur.");
        window.location.href = "../index.html";
        return false;
    }

    return true;
}


// 2. DÉCONNEXION

async function deconnexionAdmin() {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Erreur lors de la déconnexion.");
        return;
    }

    window.location.href = "connexion.html";
}


// 3. AFFICHER LES INFORMATIONS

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


// 4. AFFICHER UN DOCUMENT

async function afficherDocument(carte, titre, chemin) {

    const section = document.createElement("div");
    section.className = "document-verification";

    const titreDocument = document.createElement("h4");
    titreDocument.textContent = titre;

    section.appendChild(titreDocument);

    if (!chemin) {
        const absence = document.createElement("p");
        absence.textContent = "Document non fourni.";
        section.appendChild(absence);
        carte.appendChild(section);
        return;
    }

    const chargement = document.createElement("p");
    chargement.textContent = "Chargement du document...";

    section.appendChild(chargement);
    carte.appendChild(section);

    const { data, error } = await supabaseClient
        .storage
        .from("verification-documents")
        .createSignedUrl(chemin, 3600);

    chargement.remove();

    if (error || !data?.signedUrl) {

        console.error("Erreur document :", error);

        const erreur = document.createElement("p");
        erreur.textContent = "Impossible de charger ce document.";

        section.appendChild(erreur);
        return;
    }

    const image = document.createElement("img");

    image.src = data.signedUrl;
    image.alt = titre;
    image.className = "admin-document-image";
    image.loading = "lazy";

    const lien = document.createElement("a");

    lien.href = data.signedUrl;
    lien.target = "_blank";
    lien.rel = "noopener noreferrer";
    lien.textContent = "Ouvrir le document en grand";

    section.appendChild(image);
    section.appendChild(lien);
}


// 5. VALIDER OU REFUSER UNE DEMANDE

async function traiterDemande(id, statut) {

    let commentaire = null;

    if (statut === "verified") {

        const confirmation = confirm(
            "Confirmer la validation de cette demande ?"
        );

        if (!confirmation) return;

    } else {

        commentaire = prompt(
            "Indique le motif du refus de cette demande :"
        );

        if (commentaire === null) return;

        commentaire = commentaire.trim();

        if (!commentaire) {
            alert("Le motif du refus est obligatoire.");
            return;
        }
    }

    const { error } = await supabaseClient.rpc(
        "admin_review_verification",
        {
            p_request_id: id,
            p_status: statut,
            p_comment: commentaire
        }
    );

    if (error) {

        console.error("Erreur de traitement :", error);

        alert("Impossible de traiter cette demande : " + error.message);

        return;
    }

    alert(
        statut === "verified"
            ? "Demande validée avec succès."
            : "Demande refusée avec succès."
    );

    await chargerDemandes();
}


// 6. CRÉER LES BOUTONS DE DÉCISION

function ajouterBoutonsDecision(carte, demande) {

    const zoneBoutons = document.createElement("div");

    zoneBoutons.className = "admin-actions";

    const boutonValider = document.createElement("button");

    boutonValider.type = "button";
    boutonValider.textContent = "Valider";
    boutonValider.className = "admin-btn-valider";

    boutonValider.addEventListener("click", () => {
        traiterDemande(demande.id, "verified");
    });

    const boutonRefuser = document.createElement("button");

    boutonRefuser.type = "button";
    boutonRefuser.textContent = "Refuser";
    boutonRefuser.className = "admin-btn-refuser";

    boutonRefuser.addEventListener("click", () => {
        traiterDemande(demande.id, "rejected");
    });

    zoneBoutons.appendChild(boutonValider);
    zoneBoutons.appendChild(boutonRefuser);

    carte.appendChild(zoneBoutons);
}


// 7. CHARGER LES DEMANDES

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

        zone.textContent = "Impossible de charger les demandes.";

        return;
    }

    const demandes = data || [];

    // Nombre de demandes en attente

    const nombreAttente = demandes.filter(
        demande => demande.status === "pending"
    ).length;

    document.getElementById("demandes-attente").textContent =
        nombreAttente;

    zone.replaceChildren();

    if (demandes.length === 0) {

        zone.textContent = "Aucune demande de vérification.";

        return;
    }

    // Afficher toutes les demandes

    for (const demande of demandes) {

        const carte = document.createElement("article");

        carte.className = "demande-card";

        // Statut

        const statuts = {
            pending: "En attente",
            verified: "Validée",
            rejected: "Refusée"
        };

        const titre = document.createElement("h3");

        titre.textContent =
            (statuts[demande.status] || "Inconnu")
            + " - " + demande.domain;

        carte.appendChild(titre);

        // Informations générales

        ajouterInformation(carte, "Identifiant utilisateur", demande.user_id);
        ajouterInformation(carte, "Département", demande.departement);
        ajouterInformation(carte, "Commune", demande.commune);
        ajouterInformation(carte, "Arrondissement", demande.arrondissement);

        // Informations du conducteur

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
        }

        // Carte CIP : pour tous les domaines

        await afficherDocument(
            carte,
            "Carte CIP",
            demande.cip_document_path
        );

        // Permis : pour les conducteurs en attente

        if (
            demande.domain === "conducteur" &&
            demande.status === "pending"
        ) {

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

        // Boutons uniquement pour les demandes
        // en attente de commerçant ou conducteur

        if (
            demande.status === "pending" &&
            ["commercant", "conducteur"].includes(demande.domain)
        ) {

            ajouterBoutonsDecision(carte, demande);
        }

        zone.appendChild(carte);
    }

    console.log("Demandes chargées :", demandes.length);
}


// 8. INITIALISATION

document.addEventListener("DOMContentLoaded", async () => {

    const accesAutorise = await verifierAccesAdmin();

    if (!accesAutorise) return;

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
