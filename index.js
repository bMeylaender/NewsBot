require("dotenv").config();
const { Client, GatewayIntentBits } = require("discord.js");
const Parser = require("rss-parser");
const cron = require("node-cron");

// Initialisation du client Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// Initialisation du parser RSS
const parser = new Parser();

const { EmbedBuilder } = require("discord.js");

// Fonction pour récupérer et envoyer les news
async function fetchAndSendNews(channel, cat) {
  try {
    let feeds;
    let message;
    if (!cat) {
      // Flux par défaut : dev.to et Hacker News (frontpage)
      feeds = [
        "https://dev.to/feed",
        "https://hnrss.org/frontpage", // Articles populaires de Hacker News
      ];

      message = `📰 Voici les dernières news`;
      channel.send(message);
    } else {
      // Flux avec catégorie : dev.to/tag/{cat} et Hacker News filtré par mot-clé
      feeds = [
        `https://dev.to/feed/tag/${cat}`,
        `https://hnrss.org/newest?q=${cat}`,
      ];

      message = `📰 Voici les news pour la catégorie **${cat}**`;
      channel.send(message);
    }

    for (const url of feeds) {
      const feed = await parser.parseURL(url);
      const latestNews = feed.items.slice(0, 3);

      for (const news of latestNews) {
        const description =
          news.contentSnippet && news.contentSnippet.trim()
            ? news.contentSnippet.length > 200
              ? news.contentSnippet.substring(0, 200) +
                "... [Lire la suite](" +
                news.link +
                ")"
              : news.contentSnippet
            : "[Lire l'article complet](" + news.link + ")";

        const embed = new EmbedBuilder()
          .setTitle(news.title)
          .setURL(news.link)
          .setDescription(description)
          .setFooter({
            text: `Publié le ${new Date(news.isoDate).toLocaleDateString(
              "fr-FR"
            )}`,
          });

        await channel.send({ embeds: [embed] });
      }
    }
  } catch (error) {
    console.error("Erreur lors de la récupération des news :", error);
  }
}

// Planification de l'envoi quotidien à 9h du matin
cron.schedule(
  "0 9 * * *",
  () => {
    console.log("Envoi des news...");
    fetchAndSendNews();
  },
  {
    timezone: "Europe/Paris", // Ajuste selon ton fuseau horaire
  }
);

// Écoute les messages
client.on("messageCreate", async (message) => {
  // Ignore les messages du bot lui-même
  if (message.author.bot) return;

  // Si l'utilisateur envoie "!news", envoie les news
  if (message.content.startsWith("!news")) {
    // Récupère la catégorie (ou null si pas de catégorie)
    const args = message.content.split(" ").slice(1); // Ignore "!news"
    const cat = args.length > 0 ? args.join(" ") : null;

    await fetchAndSendNews(message.channel, cat);
  }
});

// Connexion du bot
client.on("ready", () => {
  console.log(`Connecté en tant que ${client.user.tag}`);
});

client.login(process.env.DISCORD_TOKEN);
