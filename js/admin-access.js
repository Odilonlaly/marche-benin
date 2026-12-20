
document.addEventListener("DOMContentLoaded", async () => {

    const client = supabaseClient;

    const lienAdministration =
        document.getElementById("lien-administration");

    if (!client || !lienAdministration) return;

    try {

        // Vérifier si un utilisateur est connecté
        const { data: { user }, error: erreurConnexion } =
            await client.auth.getUser();

        if (erreurConnexion || !user) return;

        // Vérifier les droits administrateur dans Supabase
        const { data, error } = await client.rpc("is_market_admin");

        if (error) {
            console.error(
                "Erreur de vérification administrateur :",
                error
            );
            return;
        }

        // Afficher le lien uniquement aux administrateurs
        if (data === true) {
            lienAdministration.hidden = false;
        }

    } catch (erreur) {
        console.error(
            "Erreur d'accès administrateur :",
            erreur
        );
    }

});
