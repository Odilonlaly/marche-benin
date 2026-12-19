
/* ==========================================
   MARCHÉ BÉNIN - GESTION DU PROFIL
========================================== */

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
        console.error("Erreur lors du chargement du profil :", profilError.message);
    }

    // Afficher le nom
    const nomUtilisateur = document.getElementById("nom-utilisateur");

    if (nomUtilisateur) {
        nomUtilisateur.textContent =
            profil?.full_name ||
            user.user_metadata?.full_name ||
            "Nom non renseigné";
    }

    // Afficher le téléphone
    const telephoneUtilisateur =
        document.getElementById("telephone-utilisateur");

    if (telephoneUtilisateur) {
        telephoneUtilisateur.textContent =
            profil?.phone ||
            user.user_metadata?.phone ||
            "Téléphone non renseigné";
    }

    // Afficher la photo de profil
    const photo = document.getElementById("photo-profil");

    if (photo) {
        photo.src = profil?.avatar_url || "../images/avatar-default.png";

        photo.onerror = () => {
            photo.src = "../images/avatar-default.png";
        };
    }

    // Gérer la déconnexion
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
                alert("Erreur lors de la déconnexion : " + error.message);
                return;
            }

            window.location.href = "connexion.html";
        });
    }

    console.log("Profil utilisateur chargé avec succès.");

});
