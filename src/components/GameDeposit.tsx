// src/components/GameDeposit.tsx
"use client";

import { useState } from "react";
import { Button } from "./ui/Button";

interface GameDepositProps {
  gameId: string;
  depositAmount: string; // in USD
  playerId: string;
  onSuccess?: () => void;
}

export function GameDeposit({ gameId, depositAmount, playerId, onSuccess }: GameDepositProps) {
  const [paymentIntentId, setPaymentIntentId] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAwaitingConfirmation, setIsAwaitingConfirmation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleDeposit = async () => {
    setIsProcessing(true);
    setError(null);
    
    try {
      // Create payment intent via API route (server-side for security)
      const response = await fetch('/api/payments/create-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          gameId,
          playerId,
          amount: depositAmount,
        }),
      });

      const result = await response.json();

      if (!result.success || !result.paymentIntent) {
        setError(result.error || 'Failed to create payment. Please try again.');
        setIsProcessing(false);
        return;
      }

      const paymentIntent = result.paymentIntent;
      setPaymentIntentId(paymentIntent.id);

      // If there's a checkout URL, redirect to it
      if (paymentIntent.checkout_url) {
        setCheckoutUrl(paymentIntent.checkout_url);
        // Open checkout in new window/tab
        window.open(paymentIntent.checkout_url, '_blank');
        setIsAwaitingConfirmation(true);
        setIsProcessing(false);
        pollDepositStatus();
      } else if (paymentIntent.client_secret) {
        // Handle client-side payment (Stripe-like flow)
        // For now, we'll use the checkout URL approach
        setError('Payment method not yet implemented. Please use checkout URL.');
        setIsProcessing(false);
      }
    } catch (error) {
      console.error('Deposit error:', error);
      setError('An error occurred. Please try again.');
      setIsProcessing(false);
    }
  };

  const buttonText = () => {
    if (isProcessing && !checkoutUrl) return 'Creating payment...';
    if (isAwaitingConfirmation) return 'Complete payment in new window...';
    if (isSuccess) return 'Deposit complete! ✅';
    return `Deposit $${depositAmount}`;
  };

  const pollDepositStatus = () => {
    const maxAttempts = 60; // ~5 minutes @ 5s
    let attempts = 0;

    const poll = async () => {
      attempts++;
      try {
        const response = await fetch("/api/payments/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ gameId }),
        });
        const result = await response.json();

        if (result?.success && result?.hasDeposited) {
          setIsSuccess(true);
          setIsAwaitingConfirmation(false);
          onSuccess?.();
          return;
        }

        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        } else {
          setError(
            "Payment is taking longer than expected. Please check again."
          );
          setIsAwaitingConfirmation(false);
        }
      } catch (pollError) {
        console.error("Error checking payment status:", pollError);
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000);
        } else {
          setError("Error checking payment status. Please contact support.");
          setIsAwaitingConfirmation(false);
        }
      }
    };

    setTimeout(poll, 5000);
  };

  return (
    <div className="space-y-3">
      <div className="text-sm text-gray-600">
        <p>Amount: ${depositAmount} USD</p>
        {paymentIntentId && (
          <p className="text-xs">Payment ID: {paymentIntentId.slice(0, 8)}...</p>
        )}
      </div>
      
      {checkoutUrl && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded text-sm">
          <p className="mb-2">Complete your payment:</p>
          <a 
            href={checkoutUrl} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-blue-600 underline"
          >
            Open Payment Page →
          </a>
          <p className="mt-2 text-xs text-gray-600">
            After completing payment, return here and confirm.
          </p>
        </div>
      )}
      
      <Button
        onClick={handleDeposit}
        disabled={isProcessing || isSuccess || isAwaitingConfirmation}
        isLoading={isProcessing}
        className="w-full bg-green-600 hover:bg-green-700"
      >
        {buttonText()}
      </Button>

      {isAwaitingConfirmation && (
        <Button
          onClick={pollDepositStatus}
          className="w-full"
        >
          Check payment status
        </Button>
      )}
      
      {error && (
        <p className="text-red-500 text-sm">
          {error}
        </p>
      )}
      
      {paymentIntentId && !error && (
        <p className="text-xs text-gray-600">
          Payment ID: {paymentIntentId.slice(0, 10)}...
        </p>
      )}
    </div>
  );
}
