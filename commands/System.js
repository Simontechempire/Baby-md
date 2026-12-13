import { handleCategoryCommand } from "./extended.js";
export const handleSystemCommand = ctx => handleCategoryCommand(ctx, "system");
