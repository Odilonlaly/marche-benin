
document.addEventListener("DOMContentLoaded", async () => {

    const client = supabaseClient;

    // ELEMENTS HTML
    const listeConversations = document.getElementById("liste-conversations");
    const listeMessages = document.getElementById("liste-messages");
    const chatVide = document.getElementById("chat-vide");
    const zoneChat = document.getElementById("zone-chat");
    const nomDestinataire = document.getElementById("nom-destinataire");
    const statutDestinataire = document.getElementById("statut-destinataire");
    const formMessage = document.getElementById("form-message");
    const contenuMessage = document.getElementById("contenu-message");
    const boutonEnvoyer = document.getElementById("envoyer-message");
    const rechercheConversation = document.getElementById("recherche-conversation");
    const boutonRetour = document.getElementById("retour-dashboard");
    const messagerieContainer = document.querySelector(".messagerie-container");

    let utilisateur = null;
    let conversationActive = null;
    let abonnementMessages = null;
    let conversations = [];
    let envoiEnCours = false;

    if (!client) {
        alert("Erreur de connexion à Supabase.");
        return;
    }

    // VERIFIER LA CONNEXION
    const { data: sessionData, error: sessionError } =
        await client.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.href = "../index.html";
        return;
    }

    utilisateur = sessionData.session.user;

    // RETOUR VERS LE TABLEAU DE BORD
    boutonRetour.addEventListener("click", async () => {

        const { data, error } = await client
            .from("verification_requests")
            .select("domain")
            .eq("user_id", utilisateur.id)
            .maybeSingle();

        const destinations = {
            producteur: "tableau-producteur.html",
            commercant: "tableau-commercant.html",
            acheteur: "tableau-acheteur.html",
            conducteur: "tableau-conducteur.html"
        };

        if (!error && data && destinations[data.domain]) {
            window.location.href = destinations[data.domain];
        } else {
            window.location.href = "profil.html";
        }
    });


    // DATE D'AFFICHAGE
    function formaterDate(date) {
        return new Date(date).toLocaleString("fr-FR", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit"
        });
    }


    // CHARGER LES INFORMATIONS DES UTILISATEURS
    async function chargerProfils(identifiants) {

        if (!identifiants.length) return {};

        const { data, error } = await client
            .from("profiles")
            .select("id, full_name, avatar_url")
            .in("id", identifiants);

        if (error) {
            console.warn("Informations des profils indisponibles :", error.message);
            return {};
        }

        const resultat = {};

        (data || []).forEach(profil => {
            resultat[profil.id] = profil;
        });

        return resultat;
    }


    // CHARGER LES CONVERSATIONS
    async function chargerConversations() {

        listeConversations.innerHTML = "";

        const chargement = document.createElement("p");
        chargement.className = "chargement";
        chargement.textContent = "Chargement des conversations...";
        listeConversations.appendChild(chargement);

        const { data, error } = await client
            .from("conversation_participants")
            .select(`
                conversation_id,
                conversations (
                    id,
                    created_at,
                    updated_at,
                    conversation_participants (
                        user_id
                    )
                )
            `)
            .eq("user_id", utilisateur.id);

        if (error) {
            console.error(error);
            listeConversations.textContent =
                "Impossible de charger les conversations.";
            return;
        }

        const resultats = (data || [])
            .filter(item => item.conversations)
            .map(item => item.conversations);

        const identifiants = [];

        resultats.forEach(conversation => {
            (conversation.conversation_participants || []).forEach(participant => {
                if (participant.user_id !== utilisateur.id) {
                    identifiants.push(participant.user_id);
                }
            });
        });

        const profils = await chargerProfils([...new Set(identifiants)]);

        const idsConversations = resultats.map(c => c.id);

        let derniersMessages = [];

        if (idsConversations.length) {

            const { data: messages, error: erreurMessages } = await client
                .from("messages")
                .select("conversation_id, content, created_at, sender_id")
                .in("conversation_id", idsConversations)
                .order("created_at", { ascending: false });

            if (!erreurMessages) {
                derniersMessages = messages || [];
            }
        }

        conversations = resultats.map(conversation => {

            const participants = conversation.conversation_participants || [];

            const autreParticipant = participants.find(
                p => p.user_id !== utilisateur.id
            );

            const profil = autreParticipant
                ? profils[autreParticipant.user_id]
                : null;

            const dernierMessage = derniersMessages.find(
                m => m.conversation_id === conversation.id
            );

            return {
                id: conversation.id,
                destinataireId: autreParticipant
                    ? autreParticipant.user_id
                    : null,
                nom: profil?.full_name || "Utilisateur",
                avatar: profil?.avatar_url || null,
                dernierMessage: dernierMessage?.content || "Nouvelle conversation",
                date: dernierMessage?.created_at || conversation.created_at
            };
        });

        conversations.sort(
            (a, b) => new Date(b.date) - new Date(a.date)
        );

        afficherConversations();
    }


    // AFFICHER LES CONVERSATIONS
    function afficherConversations() {

        const recherche = rechercheConversation.value
            .trim()
            .toLowerCase();

        listeConversations.innerHTML = "";

        const resultats = conversations.filter(c =>
            c.nom.toLowerCase().includes(recherche)
        );

        if (!resultats.length) {
            const message = document.createElement("p");
            message.className = "chargement";
            message.textContent = "Aucune conversation pour le moment.";
            listeConversations.appendChild(message);
            return;
        }

        resultats.forEach(conversation => {

            const bouton = document.createElement("button");
            bouton.type = "button";
            bouton.className = "conversation-item";

            if (conversation.id === conversationActive) {
                bouton.classList.add("conversation-active");
            }

            const nom = document.createElement("strong");
            nom.textContent = conversation.nom;

            const dernierMessage = document.createElement("p");
            dernierMessage.textContent = conversation.dernierMessage;

            const date = document.createElement("small");
            date.textContent = formaterDate(conversation.date);

            bouton.append(nom, dernierMessage, date);

            bouton.addEventListener("click", () => {
                ouvrirConversation(conversation);
            });

            listeConversations.appendChild(bouton);
        });
    }


    // OUVRIR UNE CONVERSATION
    async function ouvrirConversation(conversation) {

        if (abonnementMessages) {
            await client.removeChannel(abonnementMessages);
            abonnementMessages = null;
        }

        conversationActive = conversation.id;

        chatVide.hidden = true;
        zoneChat.hidden = false;

        if (messagerieContainer) {
            messagerieContainer.classList.add("chat-ouvert");
        }

        nomDestinataire.textContent = conversation.nom;
        statutDestinataire.textContent = "Conversation privée";

        afficherConversations();

        await chargerMessages();

        // ECOUTER LES NOUVEAUX MESSAGES
        abonnementMessages = client
            .channel("messages-" + conversationActive)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "messages",
                    filter: "conversation_id=eq." + conversationActive
                },
                async payload => {

                    afficherUnMessage(payload.new);

                    if (payload.new.sender_id !== utilisateur.id) {
                        await marquerCommeLu(payload.new.id);
                    }

                    await chargerConversations();
                }
            )
            .subscribe();
    }


    // CHARGER LES MESSAGES
    async function chargerMessages() {

        listeMessages.innerHTML = "";

        const { data, error } = await client
            .from("messages")
            .select("*")
            .eq("conversation_id", conversationActive)
            .order("created_at", { ascending: true });

        if (error) {
            console.error(error);
            listeMessages.textContent = "Impossible de charger les messages.";
            return;
        }

        (data || []).forEach(message => {
            afficherUnMessage(message);
        });

        // MARQUER LES MESSAGES RECUS COMME LUS
        const messagesNonLus = (data || [])
            .filter(m =>
                m.sender_id !== utilisateur.id &&
                !m.is_read
            )
            .map(m => m.id);

        if (messagesNonLus.length) {
            const { error: erreurLecture } = await client
                .from("messages")
                .update({ is_read: true })
                .in("id", messagesNonLus);

            if (erreurLecture) {
                console.warn("Lecture des messages :", erreurLecture.message);
            }
        }

        listeMessages.scrollTop = listeMessages.scrollHeight;
    }


    // AFFICHER UN MESSAGE
    function afficherUnMessage(message) {

        if (document.querySelector(
            '[data-message-id="' + message.id + '"]'
        )) {
            return;
        }

        const bulle = document.createElement("div");

        bulle.className = message.sender_id === utilisateur.id
            ? "message-bulle message-envoye"
            : "message-bulle message-recu";

        bulle.dataset.messageId = message.id;

        const texte = document.createElement("p");
        texte.textContent = message.content;

        const date = document.createElement("small");
        date.textContent = formaterDate(message.created_at);

        bulle.append(texte, date);
        listeMessages.appendChild(bulle);

        listeMessages.scrollTop = listeMessages.scrollHeight;
    }


    // MARQUER UN MESSAGE COMME LU
    async function marquerCommeLu(messageId) {

        const { error } = await client
            .from("messages")
            .update({ is_read: true })
            .eq("id", messageId)
            .eq("is_read", false);

        if (error) {
            console.warn("Impossible de marquer le message comme lu.");
        }
    }


    // ENVOYER UN MESSAGE
    formMessage.addEventListener("submit", async event => {

        event.preventDefault();

        if (envoiEnCours || !conversationActive) return;

        const contenu = contenuMessage.value.trim();

        if (!contenu) return;

        envoiEnCours = true;
        boutonEnvoyer.disabled = true;
        boutonEnvoyer.textContent = "Envoi...";

        const { data, error } = await client
            .from("messages")
            .insert({
                conversation_id: conversationActive,
                sender_id: utilisateur.id,
                content: contenu
            })
            .select()
            .single();

        if (error) {

            console.error(error);
            alert("Impossible d'envoyer le message : " + error.message);

        } else {

            contenuMessage.value = "";
            afficherUnMessage(data);
            await chargerConversations();

        }

        envoiEnCours = false;
        boutonEnvoyer.disabled = false;
        boutonEnvoyer.textContent = "Envoyer";
        contenuMessage.focus();
    });


    // RECHERCHE
    rechercheConversation.addEventListener("input", afficherConversations);


    // OUVRIR UNE CONVERSATION DEPUIS UN LIEN
    const parametres = new URLSearchParams(window.location.search);
    const destinataireId = parametres.get("user");

    if (destinataireId) {

        const { data, error } = await client.rpc(
            "create_private_conversation",
            { target_user_id: destinataireId }
        );

        if (error) {
            console.error(error);
            alert("Impossible de démarrer cette conversation : " + error.message);
        } else {
            await chargerConversations();

            const conversation = conversations.find(c => c.id === data);

            if (conversation) {
                await ouvrirConversation(conversation);
            }
        }

    } else {

        await chargerConversations();

    }

});
