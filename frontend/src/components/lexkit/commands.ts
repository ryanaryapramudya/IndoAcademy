export function commandsToCommandPaletteItems(commands: any) {
  return [
    // Format Teks
    {
      id: "bold",
      title: "Format Bold (Tebal)",
      category: "Format Teks",
      description: "Tebalkan teks terpilih di editor",
      shortcut: "Ctrl + B",
      iconName: "Bold",
      handler: () => commands.toggleBold?.(),
    },
    {
      id: "italic",
      title: "Format Italic (Miring)",
      category: "Format Teks",
      description: "Miringkan teks terpilih di editor",
      shortcut: "Ctrl + I",
      iconName: "Italic",
      handler: () => commands.toggleItalic?.(),
    },
    {
      id: "underline",
      title: "Format Underline (Garis Bawah)",
      category: "Format Teks",
      description: "Beri garis bawah pada teks terpilih",
      shortcut: "Ctrl + U",
      iconName: "Underline",
      handler: () => commands.toggleUnderline?.(),
    },
    {
      id: "strikethrough",
      title: "Format Strikethrough (Coret)",
      category: "Format Teks",
      description: "Coret teks terpilih di editor",
      iconName: "Strikethrough",
      handler: () => commands.toggleStrikethrough?.(),
    },
    {
      id: "inlineCode",
      title: "Inline Code",
      category: "Format Teks",
      description: "Format sebagai kode segaris singkat",
      iconName: "Code",
      handler: () => commands.toggleCode?.(),
    },

    // Judul & Paragraf
    {
      id: "paragraph",
      title: "Paragraf Biasa",
      category: "Struktur Paragraf",
      description: "Kembalikan teks menjadi paragraf standar",
      iconName: "Type",
      handler: () => commands.toggleParagraph?.(),
    },
    {
      id: "heading1",
      title: "Heading 1 (H1)",
      category: "Struktur Paragraf",
      description: "Ubah teks menjadi Judul Utama (Ukuran Terbesar)",
      iconName: "Heading1",
      handler: () => commands.toggleHeading?.("h1"),
    },
    {
      id: "heading2",
      title: "Heading 2 (H2)",
      category: "Struktur Paragraf",
      description: "Ubah teks menjadi Sub Judul Sekunder",
      iconName: "Heading2",
      handler: () => commands.toggleHeading?.("h2"),
    },
    {
      id: "heading3",
      title: "Heading 3 (H3)",
      category: "Struktur Paragraf",
      description: "Ubah teks menjadi Judul Bagian H3",
      iconName: "Heading3",
      handler: () => commands.toggleHeading?.("h3"),
    },
    {
      id: "heading4",
      title: "Heading 4 (H4)",
      category: "Struktur Paragraf",
      description: "Ubah teks menjadi Sub Judul H4",
      iconName: "Heading4",
      handler: () => commands.toggleHeading?.("h4"),
    },
    {
      id: "heading5",
      title: "Heading 5 (H5)",
      category: "Struktur Paragraf",
      description: "Ubah teks menjadi Sub Judul Kecil H5",
      iconName: "Heading5",
      handler: () => commands.toggleHeading?.("h5"),
    },
    {
      id: "heading6",
      title: "Heading 6 (H6)",
      category: "Struktur Paragraf",
      description: "Ubah teks menjadi Sub Judul Paling Kecil H6",
      iconName: "Heading6",
      handler: () => commands.toggleHeading?.("h6"),
    },
    {
      id: "quote",
      title: "Kutipan (Quote Block)",
      category: "Struktur Paragraf",
      description: "Format paragraf sebagai blok kutipan teks",
      iconName: "Quote",
      handler: () => commands.toggleQuote?.(),
    },
    {
      id: "codeBlock",
      title: "Blok Kode Program (Code Block)",
      category: "Struktur Paragraf",
      description: "Format paragraf sebagai blok kode sintaks",
      iconName: "Terminal",
      handler: () => commands.toggleCodeBlock?.(),
    },

    // Daftar & Elemen
    {
      id: "bulletList",
      title: "Bullet List (Daftar Poin)",
      category: "Daftar & Elemen",
      description: "Buat daftar poin bertingkat",
      iconName: "List",
      handler: () => commands.toggleUnorderedList?.(),
    },
    {
      id: "orderedList",
      title: "Numbered List (Daftar Nomor)",
      category: "Daftar & Elemen",
      description: "Buat daftar berangka berurutan",
      iconName: "ListOrdered",
      handler: () => commands.toggleOrderedList?.(),
    },
    {
      id: "horizontalRule",
      title: "Garis Pemisah (Horizontal Rule)",
      category: "Daftar & Elemen",
      description: "Sisipkan garis pemisah antar paragraf",
      iconName: "Minus",
      handler: () => commands.insertHorizontalRule?.(),
    },

    // Sisip Media & Tabel
    {
      id: "link",
      title: "Sisipkan / Edit Link URL",
      category: "Media & Tabel",
      description: "Buka dialog tautan hyperlink",
      shortcut: "Ctrl + K",
      iconName: "Link",
      handler: () => {
        const url = prompt("Enter Link URL:", "https://");
        if (url) commands.insertLink?.();
      },
    },
    {
      id: "table",
      title: "Sisipkan Tabel Grid",
      category: "Media & Tabel",
      description: "Buat tabel baris dan kolom di editor",
      iconName: "Table",
      handler: () => commands.insertTable?.({ rows: 3, columns: 3 }),
    },
    {
      id: "image",
      title: "Sisipkan Gambar (URL / Upload)",
      category: "Media & Tabel",
      description: "Sisipkan gambar baru ke dalam materi",
      iconName: "Image",
      handler: () => {
        const src = prompt("Enter Image URL:");
        if (src) commands.insertImage?.({ src });
      },
    },
    {
      id: "htmlEmbed",
      title: "Sisipkan HTML Embed Custom",
      category: "Media & Tabel",
      description: "Sisipkan blok editor kode HTML/CSS kustom",
      iconName: "FileCode",
      handler: () => commands.insertHTMLEmbed?.(),
    },

    // Riwayat
    {
      id: "undo",
      title: "Undo (Batal)",
      category: "Riwayat",
      description: "Batalkan perubahan terakhir",
      shortcut: "Ctrl + Z",
      iconName: "Undo",
      handler: () => commands.undo?.(),
    },
    {
      id: "redo",
      title: "Redo (Ulang)",
      category: "Riwayat",
      description: "Kembalikan perubahan yang dibatalkan",
      shortcut: "Ctrl + Y",
      iconName: "Redo",
      handler: () => commands.redo?.(),
    },
  ];
}

export function registerKeyboardShortcuts(commands: any, target: HTMLElement) {
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.key === "b") {
        e.preventDefault();
        commands.toggleBold?.();
      } else if (e.key === "i") {
        e.preventDefault();
        commands.toggleItalic?.();
      } else if (e.key === "u") {
        e.preventDefault();
        commands.toggleUnderline?.();
      }
    }
  };

  target.addEventListener("keydown", handleKeyDown);
  return () => target.removeEventListener("keydown", handleKeyDown);
}
