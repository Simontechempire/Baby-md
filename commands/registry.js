import { handleCategoryCommand } from "./extended.js";
import { handleAiCommand } from "./ai.js";
import { handleModeratorCommand } from "./Moderator.js";
import { handleAutoCommand } from "./Auto.js";
import { handleOwnerCommand } from "./Owner.js";
import { handleFunCommand } from "./Fun.js";
import { handleGameCommand } from "./Game.js";
import { handleStickerCommand } from "./Sticker.js";
import { handleToolsCommand } from "./Tools.js";
import { handleMediaCommand } from "./Media.js";
import { handleSystemCommand } from "./System.js";
import { handleGhostCommand } from "./Ghost.js";
import { handleAdminCommand } from "./Admin.js";
import { handleProfileCommand } from "./Profile.js";
import { handleSocialCommand } from "./Social.js";
import { handleProtectionCommand } from "./Protection.js";
import { handleStalkCommand } from "./Stalk.js";
import { handleMoviesCommand } from "./Movies.js";
import { handleDownloaderCommand } from "./Downloader.js";
import { handleSportsCommand } from "./Sports.js";
import { handleQuoteCommand } from "./Quote.js";
import { handleSearchCommand } from "./Search.js";
import { handleMakerCommand } from "./Maker.js";
const handlers=[handleAiCommand,handleModeratorCommand,handleAutoCommand,handleOwnerCommand,handleFunCommand,handleGameCommand,handleStickerCommand,handleToolsCommand,handleMediaCommand,handleSystemCommand,handleGhostCommand,handleAdminCommand,handleProfileCommand,handleSocialCommand,handleProtectionCommand,handleStalkCommand,handleMoviesCommand,handleDownloaderCommand,handleSportsCommand,handleQuoteCommand,handleSearchCommand,handleMakerCommand];
export async function handleExtendedCommand(ctx){for(const fn of handlers){if(await fn(ctx))return true;}return false;}
export { handleProtectionMessage, handleWelcomeEvent } from "./extended.js";
export const extendedMenu = {
  "AI":["ask"],
  "MODERATOR":["warn","warnings","clearwarn","del"],
  "AUTO":["welcome on|off|status"],
  "OWNER":["setbotname","ownerinfo"],
  "FUN":["coinflip","dice","8ball","compliment"],
  "GAMES":["trivia","triviaanswer 1-4"],
  "STICKER":["sticker (send image with caption)"],
  "TOOLS":["calc","base64","decode64","hash","reverse","upper","lower","charcount","wordcount","uuid","timestamp","json"],
  "MEDIA":["sendimage HTTPS_URL"],
  "SYSTEM":["memory","node","platform","cpu","serverinfo"],
  "GHOST":["ephemeral on|off"],
  "ADMIN":["announce","lock","unlock"],
  "PROFILE":["setbio","setname","getpp"],
  "SOCIAL":["reddit","github"],
  "PROTECTION":["antiword add|remove|list"],
  "STALK":["github","getpp"],
  "MOVIES":["movie"],
  "DOWNLOADER":["fetchmedia HTTPS_URL (direct files only)"],
  "SPORTS":["nba","football"],
  "QUOTE":["quote"],
  "SEARCH":["search"],
  "MAKER":["poll Question | option 1 | option 2"]
};
export function buildExtendedMenu(prefix="."){return Object.entries(extendedMenu).map(([name,items])=>"*"+name+"*\n"+items.map(x=>prefix+x).join("\n")).join("\n\n");}
