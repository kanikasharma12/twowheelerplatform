const DEFAULT_WHATSAPP_NUMBER = "919876543210";
const DEFAULT_GREETING = "Hi MotoRide, I need help with a bike rental.";

export function getWhatsAppUrl(customMessage = DEFAULT_GREETING) {
  const rawNumber = import.meta.env.VITE_WHATSAPP_NUMBER || DEFAULT_WHATSAPP_NUMBER;
  const cleanNumber = String(rawNumber).replace(/[^\d]/g, "") || DEFAULT_WHATSAPP_NUMBER;
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(customMessage)}`;
}
