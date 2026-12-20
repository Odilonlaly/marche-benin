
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
    let abonnementTempsReel = null;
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

    // DATE
    function formaterDate(date) {
        return new Date(date).toLocaleString("fr-FR", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    // CHARGER LES PROFILS
    async function chargerProfils(identifiants) {

        if (!identifiants.length) return {};

        const { data, error } = await client
            .from("profiles")
            .select("id, full_name, avatar_url")
            .in("id", identifiants);

        if (error) {
            console.warn(error.message);
            return {};
        }

        const resultat = {};

        (data || []).forEach(profil => {
            resultat[profil.id] = profil;
        });

        return resultat;
    }

    // CHARGER LES CONVERSATIONS ET LES NOTIFICATIONS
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

        let tousLesMessages = [];

        if (idsConversations.length) {

            const { data: messages, error: erreurMessages } = await client
                .from("messages")
                .select("id, conversation_id, content, created_at, sender_id, is_read")
                .in("conversation_id", idsConversations)
                .order("created_at", { ascending: false });

            if (erreurMessages) {
                console.error(erreurMessages);
            } else {
                tousLesMessages = messages || [];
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

            const messagesConversation = tousLesMessages.filter(
                m => m.conversation_id === conversation.id
            );

            const dernierMessage = messagesConversation[0];

            // COMPTER LES MESSAGES NON LUS
            const messagesNonLus = messagesConversation.filter(
                m => m.sender_id !== utilisateur.id && !m.is_read
            ).length;

            return {
                id: conversation.id,
                destinataireId: autreParticipant
                    ? autreParticipant.user_id
                    : null,
                nom: profil?.full_name || "Utilisateur",
                avatar: profil?.avatar_url || null,
                dernierMessage: dernierMessage
                    ? (dernierMessage.sender_id === utilisateur.id
                        ? "Vous : " + dernierMessage.content
                        : dernierMessage.content)
                    : "Nouvelle conversation",
                date: dernierMessage?.created_at || conversation.created_at,
                nonLus: messagesNonLus
            };
        });

        conversations.sort(
            (a, b) => new Date(b.date) - new Date(a.date)
        );

        afficherConversations();
    }

    // AFFICHER LES CONVERSATIONS ET BADGES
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

            const entete = document.createElement("div");
            entete.className = "conversation-entete";

            const nom = document.createElement("strong");
            nom.textContent = conversation.nom;

            entete.appendChild(nom);

            // BADGE ORANGE DES MESSAGES NON LUS
            if (conversation.nonLus > 0) {

                const badge = document.createElement("span");
                badge.className = "badge-non-lus";
                badge.textContent = conversation.nonLus > 99
                    ? "99+"
                    : conversation.nonLus;

                entete.appendChild(badge);
            }

            const dernierMessage = document.createElement("p");
            dernierMessage.className = "conversation-apercu";
            dernierMessage.textContent = conversation.dernierMessage;

            const date = document.createElement("small");
            date.textContent = formaterDate(conversation.date);

            bouton.append(entete, dernierMessage, date);

            bouton.addEventListener("click", () => {
                ouvrirConversation(conversation);
            });

            listeConversations.appendChild(bouton);
        });
    }

    // OUVRIR UNE CONVERSATION
    async function ouvrirConversation(conversation) {

        conversationActive = conversation.id;

        chatVide.hidden = true;
        zoneChat.hidden = false;

        if (messagerieContainer) {
            messagerieContainer.classList.add("chat-ouvert");
        }

        nomDestinataire.textContent = conversation.nom;
        statutDestinataire.textContent = "Conversation privée";

        await chargerMessages();
        await chargerConversations();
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
                console.warn(erreurLecture.message);
            }
        }

        listeMessages.scrollTop = listeMessages.scrollHeight;
    }

    // AFFICHER UN MESSAGE
    function afficherUnMessage(message) {

        if (document.querySelector(
            '[data-message-id="' + message.id + '"]'
        )) {
            actualiserStatutMessage(message);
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

        // STATUT POUR L'EXPEDITEUR
        if (message.sender_id === utilisateur.id) {

            const statut = document.createElement("small");
            statut.className = "message-statut";

            statut.textContent = message.is_read ? "✓✓ Lu" : "✓ Envoyé";

            bulle.appendChild(statut);
        }

        listeMessages.appendChild(bulle);
        listeMessages.scrollTop = listeMessages.scrollHeight;
    }

    // ACTUALISER LE STATUT ENVOYE / LU
    function actualiserStatutMessage(message) {

        const bulle = document.querySelector(
            '[data-message-id="' + message.id + '"]'
        );

        if (!bulle || message.sender_id !== utilisateur.id) return;

        const statut = bulle.querySelector(".message-statut");

        if (statut) {
            statut.textContent = message.is_read ? "✓✓ Lu" : "✓ Envoyé";
        }
    }

    // MARQUER UN MESSAGE COMME LU
    async function marquerCommeLu(messageId) {

        const { error } = await client
            .from("messages")
            .update({ is_read: true })
            .eq("id", messageId)
            .eq("is_read", false);

        if (error) {
            console.warn("Impossible de marquer le message comme lu :", error.message);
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

    // ECOUTER TOUS LES NOUVEAUX MESSAGES EN TEMPS REEL
    function activerEcouteTempsReel() {

        abonnementTempsReel = client
            .channel("notifications-messagerie-" + utilisateur.id)
            .on(
                "postgres_changes",
                {
                    event: "INSERT",
                    schema: "public",
                    table: "messages"
                },
                async payload => {

                    const message = payload.new;

                    if (message.conversation_id === conversationActive) {

                        afficherUnMessage(message);

                        if (message.sender_id !== utilisateur.id) {
                            await marquerCommeLu(message.id);
                        }
                    }

                    await chargerConversations();
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "UPDATE",
                    schema: "public",
                    table: "messages"
                },
                async payload => {

                    actualiserStatutMessage(payload.new);
                    await chargerConversations();
                }
            )
            .subscribe();
    }

    // OUVRIR UNE CONVERSATION DEPUIS UN LIEN
    const parametres = new URLSearchParams(window.location.search);
    const destinataireId = parametres.get("user");

    // ACTIVER LES NOTIFICATIONS EN TEMPS REEL
    activerEcouteTempsReel();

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
