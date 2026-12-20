
document.addEventListener("DOMContentLoaded", async () => {

    const client = supabaseClient;

    if (!client) {
        alert("Erreur de connexion à Supabase.");
        return;
    }

    const form = document.getElementById("form-produit");
    const message = document.getElementById("publication-message");
    const bouton = document.getElementById("publier-btn");
    const listeProduits = document.getElementById("liste-produits");

    const nombreProduits = document.getElementById("nombre-produits");
    const produitsDisponibles = document.getElementById("produits-disponibles");

    const nombreConversations = document.getElementById("nombre-conversations");
    const badgeMessages = document.getElementById("messages-non-lus");
    const notificationConversations = document.getElementById("notification-conversations");

    let utilisateur = null;
    let profilVendeur = null;
    let canalMessages = null;

    function afficherMessage(texte, succes = false) {
        if (!message) return;

        message.textContent = texte;
        message.style.color = succes ? "#176b3a" : "#c62828";
    }

    // IMAGE DE REMPLACEMENT
    const avatarDefaut =
        "data:image/svg+xml;charset=UTF-8," +
        encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120">
                <rect width="120" height="120" rx="60" fill="#e8f5e9"/>
                <circle cx="60" cy="43" r="22" fill="#81a98b"/>
                <path d="M18 112c3-25 19-38 42-38s39 13 42 38"
                    fill="#81a98b"/>
            </svg>
        `);

    // AFFICHER LE NOM ET LA PHOTO
    function afficherEnteteUtilisateur(profil) {
        const nomElement = document.getElementById("nom-utilisateur");
        const photoElement = document.getElementById("photo-utilisateur");

        const nom = profil.full_name || "Producteur";

        if (nomElement) {
            nomElement.textContent = nom;
        }

        if (photoElement) {
            photoElement.onerror = () => {
                photoElement.onerror = null;
                photoElement.src = avatarDefaut;
            };

            photoElement.src = profil.avatar_url || avatarDefaut;
            photoElement.alt = "Photo de " + nom;
        }

        const bienvenue = document.getElementById("nom-producteur");

        if (bienvenue) {
            bienvenue.textContent = `Bienvenue, ${nom} !`;
        }
    }

    // VÉRIFIER LA CONNEXION
    const {
        data: { user },
        error: authError
    } = await client.auth.getUser();

    if (authError || !user) {
        window.location.href = "connexion.html";
        return;
    }

    utilisateur = user;

    // CHARGER LE PROFIL
    const { data: profil, error: profilError } = await client
        .from("profiles")
        .select("full_name, avatar_url, account_status")
        .eq("id", user.id)
        .single();

    if (profilError || !profil) {
        const nomProducteur = document.getElementById("nom-producteur");

        if (nomProducteur) {
            nomProducteur.textContent = "Impossible de charger votre profil.";
        }

        console.error(profilError);
        return;
    }

    afficherEnteteUtilisateur(profil);

    // VÉRIFIER SI LE COMPTE EST SUSPENDU
    if (profil.account_status === "suspended") {
        const nomProducteur = document.getElementById("nom-producteur");

        if (nomProducteur) {
            nomProducteur.textContent =
                "Votre compte est temporairement suspendu.";
        }

        if (form) {
            form.querySelectorAll("input, select, textarea, button")
                .forEach(element => element.disabled = true);
        }

        return;
    }

    // VÉRIFIER LA VALIDATION DU PRODUCTEUR
    const { data: demande, error: demandeError } = await client
        .from("verification_requests")
        .select("domain, status, departement, commune, village")
        .eq("user_id", user.id)
        .maybeSingle();

    if (demandeError || !demande ||
        demande.domain !== "producteur" ||
        demande.status !== "verified") {

        const nomProducteur = document.getElementById("nom-producteur");

        if (nomProducteur) {
            nomProducteur.textContent =
                "Votre profil producteur n'est pas validé.";
        }

        if (form) {
            form.querySelectorAll("input, select, textarea, button")
                .forEach(element => element.disabled = true);
        }

        return;
    }

    // PRÉPARER LE PROFIL VENDEUR
    async function preparerProfilVendeur() {

        const { data: vendeur, error: vendeurError } = await client
            .from("seller_profiles")
            .select("*")
            .eq("id", user.id)
            .maybeSingle();

        if (vendeurError) throw vendeurError;

        if (vendeur) {
            profilVendeur = vendeur;

            if (vendeur.verification_status !== "verified") {
                const { data, error } = await client
                    .from("seller_profiles")
                    .update({
                        seller_type: "producteur",
                        verification_status: "verified",
                        departement: demande.departement,
                        commune: demande.commune,
                        village: demande.village
                    })
                    .eq("id", user.id)
                    .select()
                    .single();

                if (error) throw error;

                profilVendeur = data;
            }

            return;
        }

        const { data, error } = await client
            .from("seller_profiles")
            .insert({
                id: user.id,
                seller_type: "producteur",
                verification_status: "verified",
                departement: demande.departement,
                commune: demande.commune,
                village: demande.village
            })
            .select()
            .single();

        if (error) throw error;

        profilVendeur = data;
    }

    try {
        await preparerProfilVendeur();
    } catch (error) {
        console.error("Erreur profil vendeur :", error);

        afficherMessage(
            "Impossible de préparer votre profil vendeur : " + error.message
        );

        if (form) {
            form.querySelectorAll("input, select, textarea, button")
                .forEach(element => element.disabled = true);
        }

        return;
    }

    // CHARGER LES PRODUITS DU PRODUCTEUR
    async function chargerProduits() {

        if (listeProduits) {
            listeProduits.innerHTML =
                "<p>Chargement de vos produits...</p>";
        }

        const { data: produits, error } = await client
            .from("listings")
            .select("*")
            .eq("seller_id", user.id)
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Erreur chargement produits :", error);

            if (listeProduits) {
                listeProduits.textContent =
                    "Impossible de charger vos produits.";
            }

            return;
        }

        const annonces = produits || [];

        if (nombreProduits) {
            nombreProduits.textContent = annonces.length;
        }

        if (produitsDisponibles) {
            produitsDisponibles.textContent =
                annonces.filter(p => p.status === "approved").length;
        }

        if (!listeProduits) return;

        if (annonces.length === 0) {
            listeProduits.innerHTML =
                "<p>Vous n'avez pas encore publié de produit.</p>";
            return;
        }

        listeProduits.innerHTML = "";

        annonces.forEach(produit => {

            const carte = document.createElement("article");
            carte.className = "produit-card";

            if (produit.image_url) {
                const image = document.createElement("img");
                image.src = produit.image_url;
                image.alt = produit.title;
                carte.appendChild(image);
            }

            const titre = document.createElement("h3");
            titre.textContent = produit.title;
            carte.appendChild(titre);

            const description = document.createElement("p");
            description.textContent = produit.description || "";
            carte.appendChild(description);

            const quantite = document.createElement("p");
            quantite.textContent =
                `Quantité : ${produit.quantity} ${produit.unit}`;
            carte.appendChild(quantite);

            const prix = document.createElement("p");
            prix.textContent =
                `Prix : ${Number(produit.price).toLocaleString("fr-FR")} FCFA`;
            carte.appendChild(prix);

            const localisation = document.createElement("p");
            localisation.textContent =
                `${produit.commune}, ${produit.departement}`;
            carte.appendChild(localisation);

            const statut = document.createElement("p");
            statut.textContent =
                produit.status === "approved"
                    ? "Statut : Publié"
                    : `Statut : ${produit.status}`;
            carte.appendChild(statut);

            const supprimer = document.createElement("button");
            supprimer.type = "button";
            supprimer.textContent = "Supprimer cette annonce";

            supprimer.addEventListener("click", async () => {

                if (!confirm("Voulez-vous vraiment supprimer ce produit ?")) {
                    return;
                }

                supprimer.disabled = true;

                const { error: suppressionError } = await client
                    .from("listings")
                    .delete()
                    .eq("id", produit.id)
                    .eq("seller_id", user.id);

                if (suppressionError) {
                    alert("Erreur : " + suppressionError.message);
                    supprimer.disabled = false;
                    return;
                }

                await chargerProduits();
            });

            carte.appendChild(supprimer);
            listeProduits.appendChild(carte);
        });
    }

    // PUBLICATION D'UN PRODUIT
    if (form) {
        form.addEventListener("submit", async (event) => {

            event.preventDefault();
            afficherMessage("");

            const titre = document.getElementById("titre").value.trim();
            const categorie = document.getElementById("categorie").value;
            const description =
                document.getElementById("description").value.trim();

            const quantite = Number(
                document.getElementById("quantite").value
            );

            const unite = document.getElementById("unite").value;
            const prix = Number(document.getElementById("prix").value);

            const departement =
                document.getElementById("departement-produit").value;

            const commune =
                document.getElementById("commune-produit").value.trim();

            const village =
                document.getElementById("village-produit").value.trim();

            const fichier =
                document.getElementById("image-produit").files[0];

            if (!titre || !categorie || !description || !unite ||
                !departement || !commune || quantite <= 0 || prix <= 0) {

                afficherMessage(
                    "Veuillez vérifier tous les champs obligatoires."
                );

                return;
            }

            const formatsAutorises = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (fichier && !formatsAutorises.includes(fichier.type)) {
                afficherMessage("Format d'image non accepté.");
                return;
            }

            if (fichier && fichier.size > 5 * 1024 * 1024) {
                afficherMessage("La photo dépasse la limite de 5 Mo.");
                return;
            }

            bouton.disabled = true;
            bouton.textContent = "Publication en cours...";

            let cheminImage = null;

            try {

                let urlImage = null;

                if (fichier) {

                    const extensions = {
                        "image/jpeg": "jpg",
                        "image/png": "png",
                        "image/webp": "webp"
                    };

                    const nomFichier =
                        `${Date.now()}-${Math.random().toString(36).slice(2)}.${extensions[fichier.type]}`;

                    cheminImage = `${user.id}/${nomFichier}`;

                    const { error: uploadError } = await client.storage
                        .from("listing-images")
                        .upload(cheminImage, fichier, {
                            cacheControl: "3600",
                            upsert: false,
                            contentType: fichier.type
                        });

                    if (uploadError) throw uploadError;

                    const { data: imageData } = client.storage
                        .from("listing-images")
                        .getPublicUrl(cheminImage);

                    urlImage = imageData.publicUrl;
                }

                const { error: insertionError } = await client
                    .from("listings")
                    .insert({
                        seller_id: profilVendeur.id,
                        title: titre,
                        description: description,
                        category: categorie,
                        quantity: quantite,
                        unit: unite,
                        price: prix,
                        currency: "FCFA",
                        departement: departement,
                        commune: commune,
                        village: village || null,
                        image_url: urlImage,
                        status: "approved"
                    });

                if (insertionError) throw insertionError;

                afficherMessage(
                    "Félicitations ! Votre produit est publié et visible sur le marché.",
                    true
                );

                form.reset();

                await chargerProduits();

            } catch (error) {

                console.error("Erreur de publication :", error);

                if (cheminImage) {
                    await client.storage
                        .from("listing-images")
                        .remove([cheminImage]);
                }

                afficherMessage(
                    error.message ||
                    "Une erreur est survenue pendant la publication."
                );

            } finally {

                bouton.disabled = false;
                bouton.textContent = "Publier mon produit";
            }
        });
    }

    // CHARGER LES CONVERSATIONS ET LES MESSAGES NON LUS
    async function chargerStatistiquesConversations() {

        const { data: participants, error: erreurParticipants } = await client
            .from("conversation_participants")
            .select("conversation_id")
            .eq("user_id", user.id);

        if (erreurParticipants) {
            console.error("Erreur conversations :", erreurParticipants);

            if (nombreConversations) {
                nombreConversations.textContent = "—";
            }

            if (notificationConversations) {
                notificationConversations.textContent =
                    "Impossible de charger les conversations";
            }

            return;
        }

        const identifiants = [
            ...new Set((participants || []).map(item => item.conversation_id))
        ];

        if (nombreConversations) {
            nombreConversations.textContent = identifiants.length;
        }

        if (identifiants.length === 0) {

            if (badgeMessages) {
                badgeMessages.textContent = "0";
                badgeMessages.hidden = true;
            }

            if (notificationConversations) {
                notificationConversations.textContent =
                    "Aucune nouvelle notification";
            }

            return;
        }

        const { data: messages, error: erreurMessages } = await client
            .from("messages")
            .select("sender_id, is_read")
            .in("conversation_id", identifiants)
            .eq("is_read", false);

        if (erreurMessages) {
            console.error("Erreur messages non lus :", erreurMessages);

            if (notificationConversations) {
                notificationConversations.textContent =
                    "Notifications indisponibles";
            }

            return;
        }

        const messagesNonLus = (messages || []).filter(
            item => item.sender_id !== user.id
        ).length;

        if (badgeMessages) {
            badgeMessages.textContent = messagesNonLus;
            badgeMessages.hidden = messagesNonLus === 0;
        }

        if (notificationConversations) {

            if (messagesNonLus === 0) {
                notificationConversations.textContent =
                    "Aucune nouvelle notification";
            } else {
                notificationConversations.textContent =
                    messagesNonLus + (
                        messagesNonLus > 1
                            ? " nouveaux messages à lire"
                            : " nouveau message à lire"
                    );
            }
        }
    }

    // ACTUALISATION AUTOMATIQUE DES NOTIFICATIONS
    function activerNotificationsMessages() {

        canalMessages = client
            .channel("notifications-producteur-" + user.id)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "messages"
                },
                () => {
                    chargerStatistiquesConversations();
                }
            )
            .subscribe();
    }

    // DÉCONNEXION
    const boutonDeconnexion =
        document.getElementById("deconnexion-btn");

    if (boutonDeconnexion) {
        boutonDeconnexion.addEventListener("click", async () => {

            if (canalMessages) {
                await client.removeChannel(canalMessages);
            }

            const { error } = await client.auth.signOut();

            if (!error) {
                window.location.href = "connexion.html";
            } else {
                alert("Impossible de se déconnecter : " + error.message);
            }
        });
    }

    // LANCEMENT
    await chargerProduits();
    await chargerStatistiquesConversations();
    activerNotificationsMessages();

});
