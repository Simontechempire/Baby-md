import { handleCategoryCommand } from "./extended.js";
export const handleModeratorCommand = ctx => handleCategoryCommand(ctx, "moderator");
