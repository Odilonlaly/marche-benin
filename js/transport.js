
document.addEventListener("DOMContentLoaded", async () => {

    const client = supabaseClient;

    // MENU MOBILE
const boutonMenu = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".transport-nav");

if (boutonMenu && navigation) {

    boutonMenu.addEventListener("click", () => {
        navigation.classList.toggle("active");
    });

    // Fermer le menu après avoir cliqué sur un lien
    navigation.querySelectorAll("a").forEach(lien => {
        lien.addEventListener("click", () => {
            navigation.classList.remove("active");
        });
    });

}

    // ÉLÉMENTS HTML
    const listeTransports = document.getElementById("liste-transports");
    const nombreTrajets = document.getElementById("nombre-trajets");
    const messageTransport = document.getElementById("message-transport");

    const villeDepart = document.getElementById("ville-depart");
    const villeDestination = document.getElementById("ville-destination");
    const dateRecherche = document.getElementById("date-recherche");
    const boutonRecherche = document.getElementById("rechercher-transport");

    let tousLesTrajets = [];

    // PROTECTION HTML
    function securiserTexte(texte) {
        return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[caractere]);
    }

    // FORMATAGE DE LA DATE
    function formaterDate(date) {
        if (!date) return "Date non précisée";

        const valeur = new Date(date + "T00:00:00");

        if (isNaN(valeur.getTime())) return date;

        return valeur.toLocaleDateString("fr-FR", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    // AFFICHER LES TRAJETS
    function afficherTrajets(trajets) {

        listeTransports.innerHTML = "";
        nombreTrajets.textContent = trajets.length;

        if (trajets.length === 0) {
            messageTransport.textContent =
                "Aucun trajet disponible pour le moment.";
            return;
        }

        messageTransport.textContent = "";

        trajets.forEach(trajet => {

            const carte = document.createElement("article");
            carte.className = "transport-card";

            const telephone = String(trajet.phone || "").replace(/[^\d+]/g, "");

            carte.innerHTML = `
                <h3>
                    ${securiserTexte(trajet.departure_city)}
                    → 
                    ${securiserTexte(trajet.destination)}
                </h3>

                <p>
                    <strong>Date :</strong>
                    ${securiserTexte(formaterDate(trajet.departure_date))}
                </p>

                <p>
                    <strong>Heure :</strong>
                    ${securiserTexte(trajet.departure_time || "Non précisée")}
                </p>

                <p>
                    <strong>Véhicule :</strong>
                    ${securiserTexte(trajet.vehicle_type || "Non précisé")}
                </p>

                <p>
                    <strong>Places disponibles :</strong>
                    ${securiserTexte(trajet.capacity ?? "Non précisé")}
                </p>

                <p class="transport-prix">
                    ${securiserTexte(trajet.transport_price ?? "Prix à discuter")}
                    ${trajet.transport_price != null ? " FCFA" : ""}
                </p>

                <p>
                    ${securiserTexte(trajet.description || "")}
                </p>

                <div class="transport-contact">
                    ${
                        telephone
                            ? `<a href="tel:${securiserTexte(telephone)}">
                                Contacter le conducteur
                               </a>`
                            : "<span>Numéro non disponible</span>"
                    }
                </div>
            `;

            listeTransports.appendChild(carte);
        });
    }

    // CHARGER LES TRAJETS DEPUIS SUPABASE
    async function chargerTrajets() {

        messageTransport.textContent = "Chargement des trajets...";

        const { data, error } = await client
            .from("transport_offers")
            .select("*")
            .eq("status", "available")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Erreur de chargement :", error);

            messageTransport.textContent =
                "Impossible de charger les trajets. Réessaie plus tard.";

            return;
        }

        tousLesTrajets = data || [];

        afficherTrajets(tousLesTrajets);
    }

    // RECHERCHER UN TRAJET
    boutonRecherche.addEventListener("click", (event) => {

        event.preventDefault();

        const depart = villeDepart.value.trim().toLowerCase();
        const destination = villeDestination.value.trim().toLowerCase();
        const date = dateRecherche.value;

        const resultats = tousLesTrajets.filter(trajet => {

            const correspondDepart =
                !depart ||
                (trajet.departure_city || "").toLowerCase().includes(depart);

            const correspondDestination =
                !destination ||
                (trajet.destination || "").toLowerCase().includes(destination);

            const correspondDate =
                !date || trajet.departure_date === date;

            return correspondDepart &&
                   correspondDestination &&
                   correspondDate;
        });

        afficherTrajets(resultats);
    });

    // ACTUALISATION AUTOMATIQUE AVEC SUPABASE REALTIME
    client
        .channel("offres-transport-public")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "transport_offers"
            },
            () => {
                chargerTrajets();
            }
        )
        .subscribe();

    // PREMIER CHARGEMENT
    await chargerTrajets();

});
