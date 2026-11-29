
export interface BotCommand {
  name: string;
  description: string;
  category: string;
  usage: string;
}

export const commands: BotCommand[] = [
  // GENERAL
  { name: "/ping", description: "Check if the bot is online.", category: "General", usage: "/ping" },
  { name: "/about", description: "Learn about Quest Master.", category: "General", usage: "/about" },
  { name: "/commands", description: "View all bot commands.", category: "General", usage: "/commands" },

  // QUESTS
  { name: "/daily", description: "Get your daily quests.", category: "Quests", usage: "/daily" },
  { name: "/quests", description: "View your daily quests.", category: "Quests", usage: "/quests" },
  { name: "/claim", description: "Claim completed quest rewards.", category: "Quests", usage: "/claim" },

  // ECONOMY
  { name: "/balance", description: "View your Candies balance.", category: "Economy", usage: "/balance" },
  { name: "/work", description: "Work to earn Candies.", category: "Economy", usage: "/work" },
  { name: "/dailyreward", description: "Claim your daily Candies reward.", category: "Economy", usage: "/dailyreward" },
  { name: "/gift", description: "Gift Candies, items or roles.", category: "Economy", usage: "/gift" },
  { name: "/pay", description: "Send Candies to another member.", category: "Economy", usage: "/pay" },

  // PROGRESSION
  { name: "/profile", description: "View your XP, level, Candies and streak.", category: "Progression", usage: "/profile" },
  { name: "/leaderboard", description: "View the server leaderboard.", category: "Progression", usage: "/leaderboard" },

  // SHOP & INVENTORY
  { name: "/shop", description: "View the server shop.", category: "Shop & Inventory", usage: "/shop" },
  { name: "/roleshop", description: "View the role shop.", category: "Shop & Inventory", usage: "/roleshop" },
  { name: "/inventory", description: "View your inventory.", category: "Shop & Inventory", usage: "/inventory" },
  { name: "/buy", description: "Buy an item.", category: "Shop & Inventory", usage: "/buy" },
  { name: "/buyrole", description: "Buy a temporary role.", category: "Shop & Inventory", usage: "/buyrole" },
  { name: "/sell", description: "Sell an item.", category: "Shop & Inventory", usage: "/sell" },

  // CRATES & BOOSTS
  { name: "/crates", description: "View available crates.", category: "Crates & Boosts", usage: "/crates" },
  { name: "/openmysterybox", description: "Open a Mystery Box.", category: "Crates & Boosts", usage: "/openmysterybox" },
  { name: "/openpremiumcrate", description: "Open a Premium Crate.", category: "Crates & Boosts", usage: "/openpremiumcrate" },
  { name: "/openchampioncrate", description: "Open a Champion Crate.", category: "Crates & Boosts", usage: "/openchampioncrate" },
  { name: "/boosts", description: "View available boosts.", category: "Crates & Boosts", usage: "/boosts" },
  { name: "/usecandyboost", description: "Use a Candy Boost.", category: "Crates & Boosts", usage: "/usecandyboost" },
  { name: "/useluckyboost", description: "Use a Lucky Boost.", category: "Crates & Boosts", usage: "/useluckyboost" },
  { name: "/usexpboost", description: "Use an XP Boost.", category: "Crates & Boosts", usage: "/usexpboost" },
  { name: "/usestreaksaver", description: "Protect your daily streak.", category: "Crates & Boosts", usage: "/usestreaksaver" },
  { name: "/usecustomcolor", description: "Choose your custom role color.", category: "Crates & Boosts", usage: "/usecustomcolor" },

  // COMMUNITY & VOUCHES
  { name: "/gamepass", description: "Show a Roblox user's game passes.", category: "Community", usage: "/gamepass" },
  { name: "/vouch", description: "Give a vouch to a member.", category: "Vouches", usage: "/vouch" },
  { name: "/vouches", description: "Check a user's vouch count.", category: "Vouches", usage: "/vouches" },
  { name: "/vouchleaderboard", description: "View the vouch leaderboard.", category: "Vouches", usage: "/vouchleaderboard" },

  // MINI-GAMES
  { name: "/minigames", description: "View available mini-games.", category: "Mini-Games", usage: "/minigames" },
  { name: "/headstails", description: "Play Heads or Tails.", category: "Mini-Games", usage: "/headstails" },
  { name: "/quickreaction", description: "Test your reaction speed.", category: "Mini-Games", usage: "/quickreaction" },
  { name: "/guessnumber", description: "Guess a number from 1–10.", category: "Mini-Games", usage: "/guessnumber" },
  { name: "/numberroll", description: "Roll a random number.", category: "Mini-Games", usage: "/numberroll" },
  { name: "/rockpaperscissors", description: "Play Rock Paper Scissors.", category: "Mini-Games", usage: "/rockpaperscissors" },
  { name: "/mines", description: "Play Mines using an amount of Candies to bet.", category: "Mini-Games", usage: "/mines" },
  { name: "/candyflip", description: "Flip a candy using virtual Candies.", category: "Mini-Games", usage: "/candyflip" },

  // ADMIN
  { name: "/addcandies", description: "Add Candies to a user.", category: "Admin", usage: "/addcandies" },
  { name: "/removecandies", description: "Remove Candies from a user.", category: "Admin", usage: "/removecandies" },
  { name: "/resetcandies", description: "Reset a user's Candies.", category: "Admin", usage: "/resetcandies" },
  { name: "/addxp", description: "Add XP to a user.", category: "Admin", usage: "/addxp" },
  { name: "/removexp", description: "Remove a user's XP.", category: "Admin", usage: "/removexp" },
  { name: "/resetxp", description: "Reset a user's XP.", category: "Admin", usage: "/resetxp" },
  { name: "/resetleaderboard", description: "Reset the leaderboard.", category: "Admin", usage: "/resetleaderboard" },
  { name: "/createquest", description: "Create a custom quest.", category: "Admin", usage: "/createquest" },
  { name: "/deletequest", description: "Delete a custom quest.", category: "Admin", usage: "/deletequest" },
  { name: "/resetdaily", description: "Reset daily quests.", category: "Admin", usage: "/resetdaily" },
  { name: "/additem", description: "Add an item to the shop.", category: "Admin", usage: "/additem" },
  { name: "/removeitem", description: "Remove a shop item.", category: "Admin", usage: "/removeitem" },
  { name: "/edititem", description: "Edit a shop item.", category: "Admin", usage: "/edititem" },
  { name: "/addrole", description: "Add a role to the role shop.", category: "Admin", usage: "/addrole" },
  { name: "/roleremove", description: "Remove a role from the role shop.", category: "Admin", usage: "/roleremove" },
  { name: "/editrole", description: "Edit a role in the role shop.", category: "Admin", usage: "/editrole" },
  { name: "/setbotchannel", description: "Set the bot announcement channel.", category: "Admin", usage: "/setbotchannel" },
  { name: "/setvouchchannel", description: "Set the vouch channel.", category: "Admin", usage: "/setvouchchannel" }
];
