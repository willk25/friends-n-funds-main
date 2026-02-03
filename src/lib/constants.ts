/**
 * Application constants and configuration values.
 * 
 * This file contains all the configuration constants used throughout the application.
 * These values are either sourced from environment variables or hardcoded and provide
 * configuration for the app's appearance, behavior, and integration settings.
 */

// --- App Configuration ---
/**
 * The base URL of the application.
 * Used for generating absolute URLs for assets and API endpoints.
 */
export const APP_URL = process.env.NEXT_PUBLIC_URL!;

/**
 * The name of the application as displayed to users.
 * Used in titles, headers, and metadata.
 */
export const APP_NAME = 'Friends n Funds';

/**
 * A brief description of the application's functionality.
 * Used in metadata and descriptions.
 */
export const APP_DESCRIPTION = 'Social circle no-loss gambling';

/**
 * The primary category for the application.
 * Used for categorization and discovery.
 */
export const APP_PRIMARY_CATEGORY = 'social';

/**
 * Tags associated with the application.
 * Used for search and discovery.
 */
export const APP_TAGS = ['social', 'games', 'gambling'];

// --- Asset URLs ---
/**
 * URL for the app's icon image.
 * Used in UI elements and metadata.
 */
export const APP_ICON_URL = `${APP_URL}/icon.png`;

/**
 * URL for the app's Open Graph image.
 * Used for social media sharing and previews.
 */
export const APP_OG_IMAGE_URL = `${APP_URL}/api/opengraph-image`;

/**
 * URL for the app's splash screen image.
 * Displayed during app loading.
 */
export const APP_SPLASH_URL = `${APP_URL}/splash.png`;

/**
 * Background color for the splash screen.
 * Used as fallback when splash image is loading.
 */
export const APP_SPLASH_BACKGROUND_COLOR = "#f7f7f7";

// --- UI Configuration ---
/**
 * Text displayed on the main action button.
 * Used for the primary call-to-action.
 */
export const APP_BUTTON_TEXT = 'Open FnF';

// --- Integration Configuration ---
/**
 * Webhook URL for receiving events.
 * Used for webhook endpoints.
 */
export const APP_WEBHOOK_URL = `${APP_URL}/api/webhook`;
