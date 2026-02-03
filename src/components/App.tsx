"use client";

import { useState } from "react";
import { Header } from "~/components/ui/Header";
import { Footer } from "~/components/ui/Footer";
import { HomeTab, ActionsTab } from "~/components/ui/tabs";
import { Auth } from "~/components/Auth";
import { useAuth } from "~/app/providers";

// --- Types ---
export enum Tab {
  Home = "home",
  Actions = "actions",
}

export interface AppProps {
  title?: string;
}

/**
 * App component serves as the main container for the application.
 * 
 * This component orchestrates the overall app experience by:
 * - Managing tab navigation and state
 * - Handling user authentication state
 * - Rendering the appropriate tab content based on user selection
 * 
 * Features:
 * - Tab-based navigation (Home, Game actions)
 * - Supabase authentication
 * - Whop payment and escrow management
 * - Error handling and display
 * 
 * @param props - Component props
 * @param props.title - Optional title for the app (defaults to "Friends n Funds")
 */
export default function App(
  { title }: AppProps = { title: "Friends n Funds" }
) {
  const [currentTab, setCurrentTab] = useState<Tab>(Tab.Home);
  const { user, loading } = useAuth();

  // --- Early Returns ---
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="spinner h-8 w-8 mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  // Require authentication
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Auth />
      </div>
    );
  }

  // --- Render ---
  return (
    <div className="min-h-screen">
      {/* Header */}
      <Header user={user} />

      {/* Main content */}
      <div className="container mx-auto px-4 py-8 pb-24">
        {/* Main title */}
        <h1 className="text-2xl font-bold text-center mb-4">{title}</h1>

        {/* Tab content rendering */}
        {currentTab === Tab.Home && <HomeTab user={user} />}
        {currentTab === Tab.Actions && <ActionsTab user={user} />}

        {/* Footer with navigation */}
        <Footer activeTab={currentTab} setActiveTab={setCurrentTab} />
      </div>
    </div>
  );
}
