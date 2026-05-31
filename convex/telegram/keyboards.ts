// Telegram keyboard helpers for inline buttons

export function approvalKeyboard(draftId: string) {
  return {
    inline_keyboard: [
      [
        { text: "✅ Approve", callback_data: `approve:${draftId}` },
        { text: "❌ Reject", callback_data: `reject:${draftId}` },
      ],
      [
        { text: "✏️ Edit", callback_data: `edit:${draftId}` },
      ],
    ],
  };
}

export function approveAllKeyboard(draftIds: string[]) {
  return {
    inline_keyboard: [
      [
        { text: "✅ Approve All", callback_data: `approve_all:${draftIds.join(",")}` },
      ],
      ...draftIds.slice(0, 5).map((id) => [
        { text: `View ${id.substring(0, 8)}...`, callback_data: `view:${id}` },
      ]),
    ],
  };
}

export function autonomyChangeKeyboard(podName: string, newLevel: string) {
  return {
    inline_keyboard: [
      [
        { text: `🎓 ${podName} graduated to ${newLevel}`, callback_data: `acknowledge_autonomy:${podName}` },
      ],
    ],
  };
}