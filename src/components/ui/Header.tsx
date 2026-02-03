"use client";

import { useState } from "react";
import { APP_NAME } from "~/lib/constants";
import type { User } from "@supabase/supabase-js";
import { supabase } from "~/lib/supabase";

type HeaderProps = {
  user?: User | null;
};

export function Header({ user }: HeaderProps) {
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setIsUserDropdownOpen(false);
  };

  return (
    <div className="relative">
      <div 
        className="mt-4 mb-4 mx-4 px-2 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-between border-[3px] border-double border-primary"
      >
        <div className="text-lg font-light">
          Welcome, {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User'}!
        </div>
        {user && (
          <div 
            className="cursor-pointer"
            onClick={() => {
              setIsUserDropdownOpen(!isUserDropdownOpen);
            }}
          >
            {user.user_metadata?.avatar_url ? (
              <img 
                src={user.user_metadata.avatar_url} 
                alt="Profile" 
                className="w-10 h-10 rounded-full border-2 border-primary"
              />
            ) : (
              <div className="w-10 h-10 rounded-full border-2 border-primary bg-gray-300 dark:bg-gray-600 flex items-center justify-center">
                <span className="text-sm font-semibold">
                  {user.email?.charAt(0).toUpperCase() || 'U'}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
      {user && (
        <>      
          {isUserDropdownOpen && (
            <div className="absolute top-full right-0 z-50 w-fit mt-1 mx-4 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700">
              <div className="p-3 space-y-2">
                <div className="text-right">
                  <h3 className="font-bold text-sm">
                    {user.user_metadata?.full_name || user.email?.split('@')[0] || 'User'}
                  </h3>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    {user.email}
                  </p>
                </div>
                <button
                  onClick={handleSignOut}
                  className="w-full mt-2 px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
