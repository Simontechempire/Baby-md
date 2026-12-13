import { handleCategoryCommand } from "./extended.js";
export const handleMoviesCommand = ctx => handleCategoryCommand(ctx, "movies");
