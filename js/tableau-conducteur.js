
document.addEventListener("DOMContentLoaded", async () => {

    const client = supabaseClient;

    if (!client) {
        alert("Erreur de connexion à Supabase.");
        return;
    }

    const nomUtilisateur = document.getElementById("nom-utilisateur");
    const nomConducteur = document.getElementById("nom-conducteur");
    const photoUtilisateur = document.getElementById("photo-utilisateur");

    const nombreDisponibilites = document.getElementById("nombre-disponibilites");
    const nombreTrajets = document.getElementById("nombre-trajets");
    const nombreConversations = document.getElementById("nombre-conversations");

    const badgeMessages = document.getElementById("messages-non-lus");
    const notificationConversations = document.getElementById("notification-conversations");

    const formulaire = document.getElementById("form-disponibilite");
    const boutonPublier = document.getElementById("publier-disponibilite-btn");
    const message = document.getElementById("message-disponibilite");

    const listeDisponibilites = document.getElementById("liste-disponibilites");
    const boutonDeconnexion = document.getElementById("deconnexion-btn");

    let utilisateur = null;
    let canalMessages = null;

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
        .select("full_name, avatar_url, account_status, phone")
        .eq("id", utilisateur.id)
        .single();

    if (profilError || !profil) {
        alert("Impossible de charger votre profil.");
        return;
    }

    if (profil.account_status === "suspended") {
        alert("Votre compte est suspendu.");
        window.location.href = "profil.html";
        return;
    }

    nomUtilisateur.textContent = profil.full_name || "Conducteur";
    nomConducteur.textContent = profil.full_name || "Conducteur";

    if (profil.avatar_url) {
        photoUtilisateur.src = profil.avatar_url;
    }

    // VÉRIFIER LE DOMAINE
    const { data: verification, error: verificationError } = await client
        .from("verification_requests")
        .select("domain, status")
        .eq("user_id", utilisateur.id)
        .maybeSingle();

    if (
        verificationError ||
        !verification ||
        verification.domain !== "conducteur" ||
        verification.status !== "verified"
    ) {
        window.location.href = "profil.html";
        return;
    }

    // REMPLIR LE TÉLÉPHONE
    const telephone = document.getElementById("telephone-transport");

    if (telephone) {
        telephone.value = profil.phone || "";
    }

    // CHARGER LES DISPONIBILITÉS
    async function chargerDisponibilites() {

        listeDisponibilites.innerHTML =
            "<p>Chargement de vos disponibilités...</p>";

        const { data: offres, error } = await client
            .from("transport_offers")
            .select("*")
            .eq("driver_id", utilisateur.id)
            .order("created_at", { ascending: false });

        if (error) {
            console.error(error);
            listeDisponibilites.innerHTML =
                "<p>Impossible de charger vos disponibilités.</p>";
            return;
        }

        nombreDisponibilites.textContent = offres.length;

        if (offres.length === 0) {
            listeDisponibilites.innerHTML =
                "<p>Vous n'avez publié aucune disponibilité.</p>";
            return;
        }

        listeDisponibilites.innerHTML = "";

        offres.forEach(offre => {

            const carte = document.createElement("div");
            carte.className = "disponibilite-card";

            const titre = document.createElement("h3");
            titre.textContent =
                offre.departure_city + " → " + offre.destination;

            const date = document.createElement("p");
            date.textContent = "Date : " + offre.departure_date;

            const heure = document.createElement("p");
            heure.textContent = "Heure : " + offre.departure_time;

            const vehicule = document.createElement("p");
            vehicule.textContent = "Véhicule : " + offre.vehicle_type;

            const capacite = document.createElement("p");
            capacite.textContent = "Capacité : " + offre.capacity;

            const prix = document.createElement("p");
            prix.textContent =
                "Prix : " +
                Number(offre.transport_price).toLocaleString("fr-FR") +
                " FCFA";

            const statut = document.createElement("p");
            statut.textContent = "Statut : " + offre.status;

            const boutonSupprimer = document.createElement("button");
            boutonSupprimer.textContent = "Supprimer";

            boutonSupprimer.addEventListener("click", async () => {

                if (!confirm("Voulez-vous supprimer cette disponibilité ?")) {
                    return;
                }

                const { error: suppressionError } = await client
                    .from("transport_offers")
                    .delete()
                    .eq("id", offre.id)
                    .eq("driver_id", utilisateur.id);

                if (suppressionError) {
                    alert("Erreur lors de la suppression.");
                    console.error(suppressionError);
                    return;
                }

                alert("Disponibilité supprimée.");
                chargerDisponibilites();
            });

            carte.appendChild(titre);
            carte.appendChild(date);
            carte.appendChild(heure);
            carte.appendChild(vehicule);
            carte.appendChild(capacite);
            carte.appendChild(prix);
            carte.appendChild(statut);
            carte.appendChild(boutonSupprimer);

            listeDisponibilites.appendChild(carte);
        });
    }

    // STATISTIQUES DES CONVERSATIONS
    async function chargerStatistiquesConversations() {

        const { data: participants, error: erreurParticipants } =
            await client
                .from("conversation_participants")
                .select("conversation_id")
                .eq("user_id", utilisateur.id);

        if (erreurParticipants) {
            console.error(erreurParticipants);
            return;
        }

        const ids = [
            ...new Set((participants || []).map(p => p.conversation_id))
        ];

        nombreConversations.textContent = ids.length;

        if (ids.length === 0) {
            badgeMessages.hidden = true;
            badgeMessages.textContent = "0";

            notificationConversations.textContent =
                "Aucune nouvelle notification";

            return;
        }

        const { data: messages, error: erreurMessages } =
            await client
                .from("messages")
                .select("sender_id, is_read")
                .in("conversation_id", ids)
                .eq("is_read", false);

        if (erreurMessages) {
            console.error(erreurMessages);
            return;
        }

        const nonLus = (messages || []).filter(
            m => m.sender_id !== utilisateur.id
        ).length;

        badgeMessages.textContent = nonLus;
        badgeMessages.hidden = nonLus === 0;

        notificationConversations.textContent =
            nonLus > 0
                ? nonLus + " message(s) non lu(s)"
                : "Aucune nouvelle notification";
    }

    // NOTIFICATIONS EN TEMPS RÉEL
    canalMessages = client
        .channel("notifications-conducteur-" + utilisateur.id)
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

    // PUBLIER UNE DISPONIBILITÉ
    formulaire.addEventListener("submit", async (event) => {

        event.preventDefault();

        message.textContent = "";

        const depart = document.getElementById("depart-depart").value.trim();
        const destination = document.getElementById("destination").value.trim();
        const date = document.getElementById("date-depart").value;
        const heure = document.getElementById("heure-depart").value;
        const vehicule = document.getElementById("type-vehicule").value;
        const capacite = document.getElementById("capacite").value.trim();
        const prix = document.getElementById("prix-transport").value;
        const telephone = document.getElementById("telephone-transport").value.trim();
        const description = document.getElementById("description-trajet").value.trim();

        if (
            !depart || !destination || !date || !heure ||
            !vehicule || !capacite || !prix || !telephone
        ) {
            message.textContent =
                "Veuillez remplir tous les champs obligatoires.";
            message.style.color = "red";
            return;
        }

        if (depart.toLowerCase() === destination.toLowerCase()) {
            message.textContent =
                "Le départ et la destination doivent être différents.";
            message.style.color = "red";
            return;
        }

        if (Number(prix) <= 0) {
            message.textContent =
                "Le prix doit être supérieur à zéro.";
            message.style.color = "red";
            return;
        }

        boutonPublier.disabled = true;
        boutonPublier.textContent = "Publication en cours...";

        try {

            const { error } = await client
                .from("transport_offers")
                .insert({
                    driver_id: utilisateur.id,
                    departure_city: depart,
                    destination: destination,
                    departure_date: date,
                    departure_time: heure,
                    vehicle_type: vehicule,
                    capacity: capacite,
                    transport_price: Number(prix),
                    phone: telephone,
                    description: description,
                    status: "available"
                });

            if (error) throw error;

            message.textContent =
                "Votre disponibilité a été publiée avec succès !";

            message.style.color = "green";

            formulaire.reset();
            telephone.value = profil.phone || "";

            await chargerDisponibilites();

        } catch (error) {

            console.error("Erreur :", error);

            message.textContent =
                "Erreur lors de la publication : " + error.message;

            message.style.color = "red";

        } finally {

            boutonPublier.disabled = false;
            boutonPublier.textContent = "Publier ma disponibilité";
        }
    });

    // STATISTIQUES PROVISOIRES
    nombreTrajets.textContent = "0";

    // DÉCONNEXION
    boutonDeconnexion.addEventListener("click", async () => {

        if (canalMessages) {
            await client.removeChannel(canalMessages);
        }

        const { error } = await client.auth.signOut();

        if (error) {
            alert("Erreur lors de la déconnexion.");
            return;
        }

        window.location.href = "connexion.html";
    });

    // INITIALISATION
    await chargerDisponibilites();
    await chargerStatistiquesConversations();

});
