
// ======================================
// CONFIGURATION SUPABASE - MARCHÉ BÉNIN
// ======================================

// URL du projet Supabase
const SUPABASE_URL = "https://gceojzizgfdbcjmmfnrj.supabase.co";

// Clé publiable Supabase
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ZgmrQfgV0jaI1dHuFyMopg_U8F5wm_A";

// Création du client Supabase
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log("Connexion Supabase initialisée !");

// Tester la connexion à Supabase
async function testerConnexion() {
    const { data, error } = await supabaseClient
        .from("listings")
        .select("*")
        .limit(5);

    if (error) {
        console.error("Erreur Supabase :", error.message);
    } else {
        console.log("Connexion réussie !");
        console.log("Annonces récupérées :", data);
    }
}

testerConnexion();
