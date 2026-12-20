
document.addEventListener("DOMContentLoaded", async () => {

    // VÉRIFICATION DE SUPABASE
    if (typeof supabaseClient === "undefined") {
        console.error("Supabase n'est pas initialisé.");
        alert("Erreur de connexion. Rechargez la page.");
        return;
    }

    const client = supabaseClient;

    // ÉLÉMENTS HTML
    const photoUtilisateur = document.getElementById("photo-utilisateur");
    const nomUtilisateur = document.getElementById("nom-utilisateur");
    const nomAcheteur = document.getElementById("nom-acheteur");

    const nombreProduits = document.getElementById("nombre-produits");
    const nombreDemandes = document.getElementById("nombre-demandes");
    const nombreConversations = document.getElementById("nombre-conversations");

    const badgeMessages = document.getElementById("messages-non-lus");
    const notificationConversations = document.getElementById("notification-conversations");

    const listeProduits = document.getElementById("liste-produits");
    const listeDemandes = document.getElementById("liste-demandes");
    const listeConversations = document.getElementById("liste-conversations");

    const formRecherche = document.getElementById("form-recherche");

    let tousLesProduits = [];
    let canalMessages = null;

    // IMAGE PAR DÉFAUT
    const avatarDefaut =
        "data:image/svg+xml;charset=UTF-8," +
        encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
                <rect width="100" height="100" fill="#e8eee9"/>
                <circle cx="50" cy="36" r="19" fill="#8a9b8e"/>
                <path d="M15 100c2-25 16-37 35-37s33 12 35 37" fill="#8a9b8e"/>
            </svg>
        `);

    if (photoUtilisateur) {
        photoUtilisateur.src = avatarDefaut;
        photoUtilisateur.onerror = () => {
            photoUtilisateur.src = avatarDefaut;
        };
    }

    // PROTECTION CONTRE LE CODE HTML
    function echapper(texte) {
        return String(texte ?? "").replace(/[&<>"']/g, caractere => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[caractere]);
    }

    // VÉRIFICATION DE L'UTILISATEUR CONNECTÉ
    const {
        data: { user },
        error: erreurConnexion
    } = await client.auth.getUser();

    if (erreurConnexion || !user) {
        window.location.href = "connexion.html";
        return;
    }

    // CHARGEMENT DU PROFIL
    const { data: profil, error: erreurProfil } = await client
        .from("profiles")
        .select("full_name, avatar_url, account_status")
        .eq("id", user.id)
        .single();

    if (erreurProfil) {
        console.error("Erreur de chargement du profil :", erreurProfil);
        alert("Impossible de charger votre profil.");
        return;
    }

    const nom = profil.full_name || "Acheteur";

    if (nomUtilisateur) nomUtilisateur.textContent = nom;
    if (nomAcheteur) nomAcheteur.textContent = nom;

    if (photoUtilisateur && profil.avatar_url) {
        photoUtilisateur.src = profil.avatar_url;
    }

    // VÉRIFICATION DU DOMAINE ACHETEUR
    const { data: verification, error: erreurVerification } = await client
        .from("verification_requests")
        .select("domain, status")
        .eq("user_id", user.id)
        .eq("domain", "acheteur")
        .maybeSingle();

    if (erreurVerification) {
        console.error("Erreur de vérification :", erreurVerification);
        alert("Impossible de vérifier votre compte.");
        return;
    }

    if (!verification || verification.status !== "verified") {
        window.location.href = "profil.html";
        return;
    }

    if (profil.account_status === "suspended") {
        alert("Votre compte est suspendu. Vous ne pouvez pas effectuer d'achats.");
    }

    // AFFICHAGE DES PRODUITS
    function afficherProduits(produits) {
        if (!listeProduits) return;

        if (produits.length === 0) {
            listeProduits.innerHTML = `
                <p class="aucun-produit">
                    Aucun produit ne correspond à votre recherche.
                </p>
            `;
            return;
        }

        listeProduits.innerHTML = produits.map(produit => {
            const image = produit.image_url
                ? echapper(produit.image_url)
                : "";

            return `
                <article class="produit-card">
                    ${
                        image
                        ? `<img class="produit-image"
                               src="${image}"
                               alt="${echapper(produit.title)}"
                               onerror="this.style.display='none'">`
                        : `<div class="produit-image">Image non disponible</div>`
                    }

                    <div class="produit-infos">
                        <h3>${echapper(produit.title)}</h3>

                        <p>${echapper(produit.description || "Aucune description")}</p>

                        <p>
                            Quantité :
                            ${echapper(produit.quantity ?? "Non précisée")}
                            ${echapper(produit.unit || "")}
                        </p>

                        <p class="prix-produit">
                            ${echapper(produit.price ?? "Prix à discuter")}
                            ${echapper(produit.currency || "FCFA")}
                        </p>

                        <p class="localisation-produit">
                            ${[
                                produit.village,
                                produit.commune,
                                produit.departement
                            ].filter(Boolean).map(echapper).join(", ")}
                        </p>
                    </div>
                </article>
            `;
        }).join("");
    }

    // CHARGEMENT DES ANNONCES APPROUVÉES
    async function chargerProduits() {
        if (listeProduits) {
            listeProduits.innerHTML = "<p>Chargement des produits...</p>";
        }

        const { data, error } = await client
            .from("listings")
            .select("*")
            .eq("status", "approved")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Erreur de chargement des produits :", error);

            if (listeProduits) {
                listeProduits.innerHTML =
                    "<p>Impossible de charger les produits. Réessayez plus tard.</p>";
            }
            return;
        }

        tousLesProduits = data || [];

        if (nombreProduits) {
            nombreProduits.textContent = tousLesProduits.length;
        }

        afficherProduits(tousLesProduits);
    }

    // RECHERCHE ET FILTRES
    if (formRecherche) {
        formRecherche.addEventListener("submit", evenement => {
            evenement.preventDefault();

            const recherche =
                document.getElementById("recherche-produit")?.value
                    .trim().toLowerCase() || "";

            const categorie =
                document.getElementById("categorie-recherche")?.value || "";

            const departement =
                document.getElementById("departement-recherche")?.value || "";

            const commune =
                document.getElementById("commune-recherche")?.value
                    .trim().toLowerCase() || "";

            const prixMaximum =
                document.getElementById("prix-maximum")?.value || "";

            const produitsFiltres = tousLesProduits.filter(produit => {
                const correspondRecherche =
                    !recherche ||
                    (produit.title || "").toLowerCase().includes(recherche) ||
                    (produit.description || "").toLowerCase().includes(recherche);

                const correspondCategorie =
                    !categorie ||
                    categorie === "tous" ||
                    categorie === "Toutes" ||
                    produit.category === categorie;

                const correspondDepartement =
                    !departement ||
                    departement === "tous" ||
                    departement === "Toutes" ||
                    produit.departement === departement;

                const correspondCommune =
                    !commune ||
                    (produit.commune || "").toLowerCase().includes(commune);

                const correspondPrix =
                    !prixMaximum ||
                    (
                        produit.price !== null &&
                        produit.price !== undefined &&
                        Number(produit.price) <= Number(prixMaximum)
                    );

                return correspondRecherche &&
                    correspondCategorie &&
                    correspondDepartement &&
                    correspondCommune &&
                    correspondPrix;
            });

            afficherProduits(produitsFiltres);
        });
    }

    // RÉINITIALISATION DES FILTRES
    const boutonReinitialiser =
        document.getElementById("reinitialiser-btn");

    if (boutonReinitialiser) {
        boutonReinitialiser.addEventListener("click", () => {
            if (formRecherche) formRecherche.reset();
            afficherProduits(tousLesProduits);
        });
    }

    // CHARGEMENT DES CONVERSATIONS ET DES MESSAGES NON LUS
    async function chargerStatistiquesConversations() {

        const { data: participants, error: erreurParticipants } = await client
            .from("conversation_participants")
            .select("conversation_id")
            .eq("user_id", user.id);

        if (erreurParticipants) {
            console.error("Erreur de chargement des conversations :", erreurParticipants);

            if (nombreConversations) nombreConversations.textContent = "—";
            if (notificationConversations) {
                notificationConversations.textContent = "Impossible de charger les conversations";
            }
            return;
        }

        const identifiants = [
            ...new Set((participants || []).map(item => item.conversation_id))
        ];

        if (nombreConversations) {
            nombreConversations.textContent = identifiants.length;
        }

        // AUCUNE CONVERSATION
        if (identifiants.length === 0) {
            if (badgeMessages) {
                badgeMessages.textContent = "0";
                badgeMessages.hidden = true;
            }

            if (notificationConversations) {
                notificationConversations.textContent = "Aucune nouvelle notification";
            }
            return;
        }

        // RÉCUPÉRATION DES MESSAGES NON LUS
        const { data: messages, error: erreurMessages } = await client
            .from("messages")
            .select("sender_id, is_read")
            .in("conversation_id", identifiants)
            .eq("is_read", false);

        if (erreurMessages) {
            console.error("Erreur de chargement des messages non lus :", erreurMessages);

            if (notificationConversations) {
                notificationConversations.textContent = "Notifications indisponibles";
            }
            return;
        }

        const messagesNonLus = (messages || []).filter(
            message => message.sender_id !== user.id
        ).length;

        // MISE À JOUR DU COMPTEUR
        if (badgeMessages) {
            badgeMessages.textContent = messagesNonLus;
            badgeMessages.hidden = messagesNonLus === 0;
        }

        // MISE À JOUR DE LA NOTIFICATION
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

    // ACTUALISATION AUTOMATIQUE AVEC SUPABASE REALTIME
    function activerNotificationsMessages() {

        canalMessages = client
            .channel("notifications-acheteur-" + user.id)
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

    // SECTIONS EN ATTENTE DE DÉVELOPPEMENT
    if (nombreDemandes) nombreDemandes.textContent = "—";

    if (listeDemandes) {
        listeDemandes.innerHTML =
            "<p>Vos demandes d'achat seront disponibles ici prochainement.</p>";
    }

    if (listeConversations) {
        listeConversations.innerHTML =
            "<p>Ouvrez votre messagerie pour consulter vos conversations.</p>";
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

            if (error) {
                alert("Impossible de vous déconnecter. Réessayez.");
                console.error(error);
                return;
            }

            window.location.href = "connexion.html";
        });
    }

    // LANCEMENT
    await chargerProduits();
    await chargerStatistiquesConversations();
    activerNotificationsMessages();

});
