import SupportChatbot from "./SupportChatbot";
import WhatsAppFloat from "./WhatsAppFloat";
import "./SupportWidgets.css";

export default function FloatingSupportDock() {
  return (
    <div className="mr-support-dock" aria-label="Customer support quick actions">
      <SupportChatbot />
      <WhatsAppFloat />
    </div>
  );
}
