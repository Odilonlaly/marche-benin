
document.addEventListener("DOMContentLoaded", async () => {

    const client = supabaseClient;

    if (!client) {
        alert("Erreur de connexion à Supabase.");
        return;
    }

    // ÉLÉMENTS DE LA PAGE
    const nomUtilisateur = document.getElementById("nom-utilisateur");
    const nomCommercant = document.getElementById("nom-commercant");
    const photoUtilisateur = document.getElementById("photo-utilisateur");

    const nombreProduits = document.getElementById("nombre-produits");
    const nombreVues = document.getElementById("nombre-vues");
    const nombreConversations = document.getElementById("nombre-conversations");

    const formulaire = document.getElementById("form-publication");
    const messagePublication = document.getElementById("message-publication");
    const boutonPublier = document.getElementById("publier-btn");
    const listeProduits = document.getElementById("liste-produits");

    const boutonDeconnexion = document.getElementById("deconnexion-btn");

    let utilisateur = null;
    let profilCommercant = null;

    // VÉRIFIER LA CONNEXION
    const { data: sessionData, error: sessionError } =
        await client.auth.getUser();

    if (sessionError || !sessionData.user) {
        window.location.href = "connexion.html";
        return;
    }

    utilisateur = sessionData.user;

    // CHARGER LE PROFIL
    const { data: profil, error: profilError } = await client
        .from("profiles")
        .select("full_name, avatar_url, account_status")
        .eq("id", utilisateur.id)
        .single();

    if (profilError || !profil) {
        alert("Impossible de charger votre profil.");
        return;
    }

    if (profil.account_status === "suspended") {
        alert("Votre compte est suspendu. Contactez l'administration.");
        window.location.href = "profil.html";
        return;
    }

    nomUtilisateur.textContent = profil.full_name || "Commerçant";
    nomCommercant.textContent = profil.full_name || "Commerçant";

    if (profil.avatar_url) {
        photoUtilisateur.src = profil.avatar_url;
    }

    // VÉRIFIER LE DOMAINE ET LA VALIDATION
    const { data: verification, error: verificationError } = await client
        .from("verification_requests")
        .select("domain, status")
        .eq("user_id", utilisateur.id)
        .maybeSingle();

    if (
        verificationError ||
        !verification ||
        verification.domain !== "commercant" ||
        verification.status !== "verified"
    ) {
        window.location.href = "profil.html";
        return;
    }

    // CHARGER LE PROFIL COMMERCIAL
    const { data: vendeur, error: vendeurError } = await client
        .from("seller_profiles")
        .select("*")
        .eq("id", utilisateur.id)
        .single();

    if (vendeurError || !vendeur) {
        alert("Votre profil commerçant est introuvable.");
        return;
    }

    profilCommercant = vendeur;

    // CHARGER LES PRODUITS
    async function chargerProduits() {

        listeProduits.innerHTML = "<p>Chargement des produits...</p>";

        const { data: produits, error } = await client
            .from("listings")
            .select("*")
            .eq("seller_id", profilCommercant.id)
            .order("created_at", { ascending: false });

        if (error) {
            listeProduits.innerHTML =
                "<p>Impossible de charger vos produits.</p>";
            console.error(error);
            return;
        }

        nombreProduits.textContent = produits.length;

        if (produits.length === 0) {
            listeProduits.innerHTML =
                "<p>Vous n'avez encore publié aucun produit.</p>";
            return;
        }

        listeProduits.innerHTML = "";

        produits.forEach(produit => {

            const carte = document.createElement("div");
            carte.className = "produit-card";

            const image = document.createElement("img");
            image.src = produit.image_url || "../images/produit-defaut.png";
            image.alt = produit.title || "Produit";

            const titre = document.createElement("h3");
            titre.textContent = produit.title;

            const prix = document.createElement("p");
            prix.textContent =
                Number(produit.price).toLocaleString("fr-FR") +
                " FCFA / " + (produit.unit || "");

            const quantite = document.createElement("p");
            quantite.textContent =
                "Quantité : " + produit.quantity + " " + (produit.unit || "");

            const localisation = document.createElement("p");
            localisation.textContent =
                (produit.commune || "") + " - " +
                (produit.departement || "");

            const statut = document.createElement("p");
            statut.textContent =
                "Statut : " + produit.status;

            const boutonSupprimer = document.createElement("button");
            boutonSupprimer.textContent = "Supprimer";

            boutonSupprimer.addEventListener("click", async () => {

                const confirmation = confirm(
                    "Voulez-vous vraiment supprimer ce produit ?"
                );

                if (!confirmation) return;

                const { error: suppressionError } = await client
                    .from("listings")
                    .delete()
                    .eq("id", produit.id)
                    .eq("seller_id", profilCommercant.id);

                if (suppressionError) {
                    alert("Erreur lors de la suppression.");
                    console.error(suppressionError);
                    return;
                }

                alert("Produit supprimé avec succès.");
                chargerProduits();
            });

            carte.appendChild(image);
            carte.appendChild(titre);
            carte.appendChild(prix);
            carte.appendChild(quantite);
            carte.appendChild(localisation);
            carte.appendChild(statut);
            carte.appendChild(boutonSupprimer);

            listeProduits.appendChild(carte);
        });
    }

    // PUBLIER UN PRODUIT
    formulaire.addEventListener("submit", async (event) => {

        event.preventDefault();

        messagePublication.textContent = "";

        const titre = document.getElementById("titre-produit").value.trim();
        const categorie = document.getElementById("categorie-produit").value;
        const description = document.getElementById("description-produit").value.trim();
        const quantite = document.getElementById("quantite-produit").value;
        const unite = document.getElementById("unite-produit").value;
        const prix = document.getElementById("prix-produit").value;
        const departement = document.getElementById("departement-produit").value;
        const commune = document.getElementById("commune-produit").value.trim();
        const village = document.getElementById("village-produit").value.trim();
        const fichierImage = document.getElementById("image-produit").files[0];

        if (!titre || !categorie || !quantite || !unite || !prix ||
            !departement || !commune) {
            messagePublication.textContent =
                "Veuillez remplir tous les champs obligatoires.";
            return;
        }

        if (Number(quantite) <= 0 || Number(prix) <= 0) {
            messagePublication.textContent =
                "Le prix et la quantité doivent être supérieurs à zéro.";
            return;
        }

        if (!fichierImage) {
            messagePublication.textContent =
                "Veuillez sélectionner une photo du produit.";
            return;
        }

        const formatsAutorises = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!formatsAutorises.includes(fichierImage.type)) {
            messagePublication.textContent =
                "Format accepté : JPG, PNG ou WEBP.";
            return;
        }

        if (fichierImage.size > 5 * 1024 * 1024) {
            messagePublication.textContent =
                "La photo ne doit pas dépasser 5 Mo.";
            return;
        }

        boutonPublier.disabled = true;
        boutonPublier.textContent = "Publication en cours...";

        try {

            // ENVOYER LA PHOTO
            const extension = fichierImage.name.split(".").pop();
            const nomImage =
                utilisateur.id + "/" + Date.now() + "." + extension;

            const { error: uploadError } = await client.storage
                .from("listing-images")
                .upload(nomImage, fichierImage, {
                    contentType: fichierImage.type,
                    upsert: false
                });

            if (uploadError) throw uploadError;

            const { data: imageData } = client.storage
                .from("listing-images")
                .getPublicUrl(nomImage);

            // ENREGISTRER LE PRODUIT
            const { error: insertionError } = await client
                .from("listings")
                .insert({
                    seller_id: profilCommercant.id,
                    title: titre,
                    description: description,
                    category: categorie,
                    quantity: Number(quantite),
                    unit: unite,
                    price: Number(prix),
                    currency: "XOF",
                    departement: departement,
                    commune: commune,
                    village: village,
                    image_url: imageData.publicUrl,
                    status: "approved"
                });

            if (insertionError) throw insertionError;

            messagePublication.textContent =
                "Votre produit a été publié avec succès !";

            messagePublication.style.color = "green";

            formulaire.reset();

            await chargerProduits();

        } catch (error) {

            console.error("Erreur de publication :", error);

            messagePublication.textContent =
                "Une erreur est survenue : " + error.message;

            messagePublication.style.color = "red";

        } finally {

            boutonPublier.disabled = false;
            boutonPublier.textContent = "Publier le produit";
        }
    });

    // STATISTIQUES NON ENCORE DISPONIBLES
    nombreVues.textContent = "—";
    nombreConversations.textContent = "—";

    // DÉCONNEXION
    boutonDeconnexion.addEventListener("click", async () => {

        const { error } = await client.auth.signOut();

        if (error) {
            alert("Erreur lors de la déconnexion.");
            return;
        }

        window.location.href = "connexion.html";
    });

    // INITIALISATION
    await chargerProduits();

});
