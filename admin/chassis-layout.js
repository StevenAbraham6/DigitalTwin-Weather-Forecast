// Rows are counted from the top. Double-height nodes are assigned by their lower slot.
const chassisLayout = (() => {
  const slots = [
    { number: 1, side: "right", row: 3, position: "Bottom right" },
    { number: 2, side: "right", row: 2, position: "Middle right" },
    { number: 3, side: "right", row: 1, position: "Top right" },
    { number: 4, side: "left", row: 2, position: "Middle left" },
    { number: 5, side: "left", row: 1, position: "Top left" },
  ];
  const models = ["XE130c M8", "XE150c M8"];

  function occupiedSlots(model, number) {
    const slot = slots.find((item) => item.number === number);
    if (!slot || !models.includes(model)) return [];
    if (model === "XE130c M8") return [slot];
    const upper = slots.find((item) => item.side === slot.side && item.row === slot.row - 1);
    return upper ? [slot, upper] : [];
  }

  return { slots, models, occupiedSlots };
})();

if (typeof module !== "undefined") module.exports = chassisLayout;
