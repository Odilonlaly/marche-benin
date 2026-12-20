
/* ==========================================
   MARCHÉ BÉNIN - MARCHÉ AGRICOLE
   Affichage des produits et contact vendeur
========================================== */

const zoneProduits = document.getElementById("liste-produits");
const chargement = document.getElementById("loading-produits");
const message = document.getElementById("message-produits");

function afficherMessage(texte) {
    message.textContent = texte;
}

async function chargerProduits() {
    try {
        chargement.style.display = "block";
        afficherMessage("");
        zoneProduits.innerHTML = "";

        if (!supabaseClient) {
            throw new Error("Connexion à Supabase indisponible.");
        }

        const { data: produits, error } = await supabaseClient
            .from("listings")
            .select(`
                id,
                seller_id,
                title,
                description,
                category,
                quantity,
                unit,
                price,
                currency,
                departement,
                commune,
                village,
                image_url,
                status,
                created_at
            `)
            .eq("status", "approved")
            .order("created_at", { ascending: false });

        if (error) throw error;

        chargement.style.display = "none";

        if (!produits || produits.length === 0) {
            afficherMessage(
                "Aucun produit disponible pour le moment."
            );
            return;
        }

        produits.forEach(produit => {

            const carte = document.createElement("article");
            carte.className = "produit-card";

            /* IMAGE DU PRODUIT */

            let image = "";

            if (produit.image_url) {
                if (produit.image_url.startsWith("http")) {
                    image = produit.image_url;
                } else {
                    const { data } = supabaseClient.storage
                        .from("listing-images")
                        .getPublicUrl(produit.image_url);

                    image = data.publicUrl;
                }
            }

            const photo = document.createElement("img");
            photo.className = "produit-image";
            photo.src = image || "../images/marche-agricole.jpg";
            photo.alt = produit.title || "Produit agricole";
            photo.loading = "lazy";

            photo.onerror = () => {
                photo.onerror = null;
                photo.src = "../images/marche-agricole.jpg";
            };

            /* INFORMATIONS */

            const contenu = document.createElement("div");
            contenu.className = "produit-infos";

            const categorie = document.createElement("span");
            categorie.className = "produit-categorie";
            categorie.textContent = produit.category || "Produit agricole";

            const titre = document.createElement("h3");
            titre.textContent = produit.title || "Produit sans titre";

            const description = document.createElement("p");
            description.className = "produit-description";
            description.textContent =
                produit.description || "Aucune description disponible.";

            const prix = document.createElement("p");
            prix.className = "produit-prix";
            prix.textContent =
                `${Number(produit.price || 0).toLocaleString("fr-FR")} ${produit.currency || "FCFA"}`;

            const quantite = document.createElement("p");
            quantite.className = "produit-quantite";
            quantite.textContent =
                `Quantité : ${produit.quantity || "Non précisée"} ${produit.unit || ""}`;

            const localisation = document.createElement("p");
            localisation.className = "produit-localisation";
            localisation.textContent =
                "📍 " + [
                    produit.village,
                    produit.commune,
                    produit.departement
                ].filter(Boolean).join(", ");

            /* BOUTON INTÉRESSÉ */

            const bouton = document.createElement("button");
            bouton.type = "button";
            bouton.className = "btn-interesse";
            bouton.textContent = "✉ Intéressé";

            bouton.addEventListener("click", async () => {

                try {
                    const { data: { user }, error: authError } =
                        await supabaseClient.auth.getUser();

                    if (authError || !user) {
                        alert("Connectez-vous pour contacter le vendeur.");
                        window.location.href = "../index.html";
                        return;
                    }

                    if (!produit.seller_id) {
                        alert("Impossible d'identifier le propriétaire de cette annonce.");
                        return;
                    }

                    if (user.id === produit.seller_id) {
                        alert("Vous ne pouvez pas démarrer une conversation avec vous-même.");
                        return;
                    }

                    // Ouvrir la messagerie avec le propriétaire
                    window.location.href =
                        `messagerie.html?user=${encodeURIComponent(produit.seller_id)}`;

                } catch (error) {
                    console.error("Erreur de contact :", error);
                    alert("Impossible d'ouvrir la conversation. Réessayez.");
                }
            });

            contenu.append(
                categorie,
                titre,
                description,
                prix,
                quantite,
                localisation,
                bouton
            );

            carte.append(photo, contenu);
            zoneProduits.appendChild(carte);
        });

    } catch (error) {
        console.error("Erreur de chargement :", error);

        chargement.style.display = "none";

        afficherMessage(
            "Impossible de charger les produits. Veuillez réessayer."
        );
    }
}

chargerProduits();
