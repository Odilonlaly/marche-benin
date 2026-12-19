
/*
==========================================
   MARCHÉ BÉNIN - GESTION DU PROFIL
==========================================
*/

document.addEventListener("DOMContentLoaded", async () => {

    const zoneProfil = document.querySelector(".profil-page");

    // ======================================
    // 1. VÉRIFIER LA CONNEXION
    // ======================================

    const { data: { user }, error: authError } =
        await supabaseClient.auth.getUser();

    if (authError || !user) {
        alert("Veuillez vous connecter pour accéder à votre profil.");
        window.location.href = "connexion.html";
        return;
    }

    // ======================================
    // 2. RÉCUPÉRER LE PROFIL
    // ======================================

    const { data: profil, error: profilError } =
        await supabaseClient
            .from("profiles")
            .select(`
                full_name,
                phone,
                avatar_url,
                account_status,
                suspension_reason
            `)
            .eq("id", user.id)
            .maybeSingle();

    if (profilError) {
        console.error("Erreur profil :", profilError.message);
    }

    // Nom
    document.getElementById("nom-utilisateur").textContent =
        profil?.full_name ||
        user.user_metadata?.full_name ||
        "Nom non renseigné";

    // Téléphone
    document.getElementById("telephone-utilisateur").textContent =
        profil?.phone ||
        user.user_metadata?.phone ||
        "Téléphone non renseigné";

    // Photo
    const photo = document.getElementById("photo-profil");

    photo.src = profil?.avatar_url || "../images/avatar-default.png";

    photo.onerror = () => {
        photo.src = "../images/avatar-default.png";
    };

    // ======================================
    // 3. CRÉER LA SECTION DOMAINE ET STATUT
    // ======================================

    const sectionStatut = document.createElement("section");

    sectionStatut.className = "profil-card";

    sectionStatut.innerHTML = `
        <h2>Mon domaine et mon statut</h2>
        <div id="informations-domaine">
            Chargement des informations...
        </div>
    `;

    const sectionChoix = document.querySelector(".choix-domaine");

    if (sectionChoix) {
        zoneProfil.insertBefore(sectionStatut, sectionChoix);
    }

    // ======================================
    // 4. RÉCUPÉRER LA DEMANDE DE VÉRIFICATION
    // ======================================

    const { data: demande, error: demandeError } =
        await supabaseClient
            .from("verification_requests")
            .select(`
                domain,
                status,
                admin_comment,
                created_at
            `)
            .eq("user_id", user.id)
            .maybeSingle();

    const zoneDomaine =
        document.getElementById("informations-domaine");

    if (demandeError) {

        console.error("Erreur domaine :", demandeError.message);

        zoneDomaine.textContent =
            "Impossible de charger votre domaine pour le moment.";

    } else if (!demande) {

        zoneDomaine.textContent =
            "Vous n'avez pas encore choisi de domaine.";

    } else {

        const nomsDomaines = {
            producteur: "Producteur",
            commercant: "Commerçant",
            acheteur: "Acheteur / consommateur",
            conducteur: "Conducteur"
        };

        const nomsStatuts = {
            verified: "Vérifié",
            pending: "En attente de vérification",
            rejected: "Dossier rejeté"
        };

        const domaine = nomsDomaines[demande.domain] ||
            demande.domain;

        const statut = nomsStatuts[demande.status] ||
            demande.status;

        zoneDomaine.replaceChildren();

        const ligneDomaine = document.createElement("p");
        ligneDomaine.textContent = "Domaine : " + domaine;

        const ligneStatut = document.createElement("p");
        ligneStatut.textContent = "Statut : " + statut;

        zoneDomaine.append(ligneDomaine, ligneStatut);

        if (demande.admin_comment) {
            const commentaire = document.createElement("p");
            commentaire.textContent =
                "Message de l'administration : " +
                demande.admin_comment;

            zoneDomaine.appendChild(commentaire);
        }

        // Mettre en évidence la carte choisie
        const liensDomaines =
            document.querySelectorAll(".domaine-card");

        liensDomaines.forEach(lien => {

            const correspondances = {
                "verification-producteur.html": "producteur",
                "verification-commercant.html": "commercant",
                "verification-acheteur.html": "acheteur",
                "verification-conducteur.html": "conducteur"
            };

            const fichier = lien.getAttribute("href");
            const domaineCarte = correspondances[fichier];

            if (domaineCarte === demande.domain) {
                lien.classList.add("domaine-selectionne");
            }

        });

    }

    // ======================================
    // 5. AFFICHER L'ÉTAT DU COMPTE
    // ======================================

    if (profil?.account_status === "suspended") {

        const avertissement = document.createElement("div");

        avertissement.className = "suspension-message";

        const titre = document.createElement("h3");
        titre.textContent = "Compte temporairement suspendu";

        const motif = document.createElement("p");
        motif.textContent = profil.suspension_reason ||
            "Veuillez consulter vos notifications.";

        avertissement.append(titre, motif);

        zoneProfil.insertBefore(avertissement, sectionStatut);

    }

    // ======================================
    // 6. CRÉER LA SECTION NOTIFICATIONS
    // ======================================

    const sectionNotifications = document.createElement("section");

    sectionNotifications.className = "profil-card";

    sectionNotifications.innerHTML = `
        <h2>Mes notifications</h2>
        <div id="liste-notifications">
            Chargement des notifications...
        </div>
    `;

    zoneProfil.appendChild(sectionNotifications);

    // ======================================
    // 7. RÉCUPÉRER LES NOTIFICATIONS
    // ======================================

    const { data: notifications, error: notificationError } =
        await supabaseClient
            .from("user_notifications")
            .select(`
                id,
                title,
                message,
                notification_type,
                is_read,
                created_at
            `)
            .eq("user_id", user.id)
            .order("created_at", { ascending: false });

    const zoneNotifications =
        document.getElementById("liste-notifications");

    if (notificationError) {

        console.error(
            "Erreur notifications :",
            notificationError.message
        );

        zoneNotifications.textContent =
            "Impossible de charger les notifications.";

    } else if (!notifications || notifications.length === 0) {

        zoneNotifications.textContent =
            "Vous n'avez aucune notification.";

    } else {

        zoneNotifications.replaceChildren();

        notifications.forEach(notification => {

            const carte = document.createElement("article");

            carte.className = "notification-card";

            if (!notification.is_read) {
                carte.classList.add("notification-non-lue");
            }

            const titre = document.createElement("h3");
            titre.textContent = notification.title;

            const message = document.createElement("p");
            message.textContent = notification.message;

            const date = document.createElement("small");

            date.textContent = notification.created_at
                ? new Date(notification.created_at)
                    .toLocaleString("fr-FR")
                : "";

            carte.append(titre, message, date);

            if (!notification.is_read) {

                const bouton = document.createElement("button");

                bouton.type = "button";
                bouton.textContent = "Marquer comme lu";

                bouton.addEventListener("click", async () => {

                    const { error } = await supabaseClient
                        .from("user_notifications")
                        .update({ is_read: true })
                        .eq("id", notification.id)
                        .eq("user_id", user.id);

                    if (error) {
                        alert("Impossible de marquer cette notification comme lue.");
                        console.error(error);
                        return;
                    }

                    carte.classList.remove("notification-non-lue");
                    bouton.remove();

                });

                carte.appendChild(bouton);

            }

            zoneNotifications.appendChild(carte);

        });

    }

    // ======================================
    // 8. GÉRER LA DÉCONNEXION
    // ======================================

    const boutonDeconnexion =
        document.getElementById("deconnexion-btn");

    if (boutonDeconnexion) {

        boutonDeconnexion.addEventListener("click", async () => {

            const confirmation = confirm(
                "Voulez-vous vraiment vous déconnecter ?"
            );

            if (!confirmation) return;

            const { error } = await supabaseClient.auth.signOut();

            if (error) {
                alert("Erreur de déconnexion : " + error.message);
                return;
            }

            window.location.href = "connexion.html";

        });

    }

    console.log("Profil utilisateur chargé avec succès.");

});
