import { handleCategoryCommand } from "./extended.js";
export const handleOwnerCommand = ctx => handleCategoryCommand(ctx, "owner");
