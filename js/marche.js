
// ==========================================
// MARCHÉ BÉNIN - AFFICHAGE DES PRODUITS
// ==========================================

const zoneProduits = document.getElementById("liste-produits");
const chargement = document.getElementById("loading-produits");
const message = document.getElementById("message-produits");

// Afficher un message
function afficherMessage(texte) {
    message.textContent = texte;
}

// Récupérer les produits depuis Supabase
async function chargerProduits() {

    try {

        chargement.style.display = "block";
        afficherMessage("");
        zoneProduits.innerHTML = "";

        const { data: produits, error } = await supabaseClient
            .from("listings")
            .select(`
                id,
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

        if (error) {
            throw error;
        }

        chargement.style.display = "none";

        // Aucun produit disponible
        if (!produits || produits.length === 0) {

            afficherMessage(
                "Aucun produit disponible pour le moment."
            );

            return;
        }

        // Afficher chaque produit
        produits.forEach(produit => {

            const carte = document.createElement("article");
            carte.className = "produit-card";

            // Récupérer la photo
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

            // Image du produit
            const photo = document.createElement("img");

            photo.className = "produit-image";
            photo.alt = produit.title || "Produit agricole";
            photo.src = image || "../images/marche-agricole.jpg";

            // Informations
            const contenu = document.createElement("div");
            contenu.className = "produit-infos";

            const titre = document.createElement("h3");
            titre.textContent = produit.title;

            const description = document.createElement("p");
            description.textContent = produit.description || "";

            const prix = document.createElement("p");
            prix.className = "produit-prix";
            prix.textContent =
                `${Number(produit.price).toLocaleString("fr-FR")} ${produit.currency || "FCFA"}`;

            const quantite = document.createElement("p");
            quantite.textContent =
                `Quantité : ${produit.quantity} ${produit.unit || ""}`;

            const localisation = document.createElement("p");
            localisation.textContent = [
                produit.village,
                produit.commune,
                produit.departement
            ].filter(Boolean).join(", ");

            contenu.append(
                titre,
                description,
                prix,
                quantite,
                localisation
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

// Lancer le chargement
chargerProduits();
