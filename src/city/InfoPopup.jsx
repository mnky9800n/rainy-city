import React from "react";
import DraggableWindow from "../ui/DraggableWindow.jsx";

/**
 * The little window that opens when you click a landmark or a whale.
 *
 * All the window behaviour -- anchoring beside the click, flipping when it
 * would run off the right edge, dragging with a mouse or a finger -- lives in
 * DraggableWindow now. This is just the contents.
 */
// `links` is for the rare landmark with more than one place to send you; most
// set a single linkUrl.
const InfoPopup = ({ title, logoUrl, description, linkUrl, linkText, links, screenX, screenY, onClose }) => (
  <DraggableWindow
    title={title || "Info"}
    onClose={onClose}
    anchor={{ x: screenX, y: screenY }}
    zIndex={9998}
    minWidth={260}
    maxWidth={340}
  >
    {logoUrl && (
      <img
        src={logoUrl}
        alt={title}
        style={{ height: 32, marginBottom: 10, display: "block" }}
      />
    )}

    {description && (
      <div style={{ fontSize: 12, lineHeight: 1.45, color: "#000", marginBottom: 10 }}>
        {description}
      </div>
    )}

    {(links ?? (linkUrl ? [{ url: linkUrl, text: linkText }] : [])).map(({ url, text }) => (
      <div key={url}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="os9-link">
          {text || url}
        </a>
      </div>
    ))}
  </DraggableWindow>
);

export default InfoPopup;
