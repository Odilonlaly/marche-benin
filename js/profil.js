
// ==========================================
// MARCHÉ BÉNIN - GESTION DU PROFIL
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    // Vérifier la session de l'utilisateur
    const { data: { user }, error: authError } =
        await supabaseClient.auth.getUser();

    if (authError || !user) {
        alert("Veuillez vous connecter pour accéder à votre profil.");
        window.location.href = "connexion.html";
        return;
    }

    // Récupérer les informations personnelles
    const { data: profil, error: profilError } = await supabaseClient
        .from("profiles")
        .select("full_name, phone, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

    if (profilError) {
        console.error("Erreur profil :", profilError.message);
    }

    // Récupérer les informations du vendeur
    const { data: vendeur, error: vendeurError } = await supabaseClient
        .from("seller_profiles")
        .select("seller_type, departement, commune, village")
        .eq("id", user.id)
        .maybeSingle();

    if (vendeurError) {
        console.error("Erreur vendeur :", vendeurError.message);
    }

    // Métadonnées transmises lors de l'inscription
    const metadata = user.user_metadata || {};

    // Afficher les informations
    document.getElementById("nom-utilisateur").textContent =
        profil?.full_name || "Nom non renseigné";

    document.getElementById("telephone-utilisateur").textContent =
        profil?.phone || "Téléphone non renseigné";

    document.getElementById("type-utilisateur").textContent =
        vendeur?.seller_type || metadata.profile || "Non renseigné";

    document.getElementById("departement-utilisateur").textContent =
        vendeur?.departement || metadata.departement || "Non renseigné";

    document.getElementById("commune-utilisateur").textContent =
        vendeur?.commune || metadata.commune || "Non renseignée";

    document.getElementById("village-utilisateur").textContent =
        vendeur?.village || metadata.village || "Non renseigné";

    // Afficher la photo de profil
    const photo = document.getElementById("photo-profil");

    photo.src = profil?.avatar_url || "../images/avatar-default.png";

    photo.onerror = () => {
        photo.src = "../images/avatar-default.png";
    };

    // Bouton de déconnexion
    const boutonDeconnexion = document.getElementById("deconnexion-btn");

    boutonDeconnexion.addEventListener("click", async () => {

        const confirmation = confirm("Voulez-vous vraiment vous déconnecter ?");

        if (!confirmation) return;

        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert("Erreur lors de la déconnexion : " + error.message);
            return;
        }

        window.location.href = "connexion.html";
    });

    // Bouton de modification du profil
    const boutonModifier = document.getElementById("modifier-profil-btn");

    boutonModifier.addEventListener("click", () => {
        alert("La modification du profil sera disponible prochainement.");
    });

    console.log("Profil utilisateur chargé avec succès.");

});
