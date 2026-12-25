
document.addEventListener("DOMContentLoaded", async () => {
    const zone = document.getElementById("liste-comptes");

    const { data: estAdmin, error: erreurAdmin } =
        await supabaseClient.rpc("is_market_admin");

    if (erreurAdmin || estAdmin !== true) {
        zone.textContent = "Accès réservé à l’administrateur.";
        return;
    }

    const { data, error } =
        await supabaseClient.rpc("admin_lister_comptes");

    if (error) {
        console.error(error);
        zone.textContent = "Impossible de charger les comptes.";
        return;
    }

    zone.replaceChildren();

    if (!data?.length) {
        zone.textContent = "Aucun compte inscrit.";
        return;
    }

    for (const compte of data) {
        const carte = document.createElement("article");
        carte.className = "compte-card";

        const titre = document.createElement("h2");
        titre.textContent = compte.full_name || "Compte sans nom";
        carte.appendChild(titre);

        const statuts = {
            pending: "En attente",
            verified: "Validée",
            rejected: "Refusée"
        };

        const infos = [
            ["E-mail", compte.email],
            ["Téléphone", compte.phone],
            ["Domaine", compte.domain],
            ["Vérification", statuts[compte.verification_status]
                || "Pas de dossier"],
            ["Inscription", compte.created_at
                ? new Date(compte.created_at).toLocaleString("fr-FR")
                : null]
        ];

        for (const [label, valeur] of infos) {
            const ligne = document.createElement("p");
            ligne.textContent = `${label} : ${valeur || "Non renseigné"}`;
            carte.appendChild(ligne);
        }

        zone.appendChild(carte);
    }
});
