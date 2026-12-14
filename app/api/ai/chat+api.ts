import { GoogleGenAI } from "@google/genai";

function buildLocalEduBotReply(params: {
  message: string;
  mode: "belajar" | "konseling";
  schoolName: string;
  schoolLevel: string;
}): string {
  const q = params.message.toLowerCase();

  if (params.mode === "konseling") {
    if (
      q.includes("bully") ||
      q.includes("ejek") ||
      q.includes("pukul") ||
      q.includes("ancam") ||
      q.includes("takut") ||
      q.includes("siber")
    ) {
      return `Terima kasih sudah berani bercerita kepada EduBot IV Koto. Apa yang kamu alami bukanlah salahmu, dan kamu berhak merasa aman di ${params.schoolName}.\n\nLangkah yang bisa kamu lakukan sekarang:\n1. Jika dalam bahaya fisik mendesak, segera menuju ruang guru atau pos satpam/gerbang.\n2. Buka menu **Safe-School Anti-Bullying** (tombol merah) lalu aktifkan **Mode Anonim Penuh**.\n3. Simpan **Kode Pelacakan Rahasia** (misal SAFE-IVK-XXXX) agar Tim Guru BK bisa menindaklanjuti tanpa membuka namamu.\n\nApakah kamu ingin bercerita lebih lanjut tentang apa yang sedang kamu rasakan?`;
    }
    return `Halo sahabat pelajar ${params.schoolName}. EduBot Mode Konseling siap mendengarkan dengan penuh empati.\n\nJika kamu atau temanmu mengalami tekanan, pengucilan, atau perundungan (langsung maupun di media sosial), jangan dipendam sendiri. Kamu bisa bercerita di sini atau melaporkannya secara anonim lewat menu **Safe-School Anti-Bullying** untuk didampingi Guru BK.`;
  }

  // Socratic Study Tutor Mode (step-by-step guidance without giving instant answers)
  if (q.includes("pecahan") || q.includes("matematika") || q.includes("turunan") || q.includes("hitung")) {
    return `Bagus! Mari kita pecahkan soal Matematika ini secara bertahap (Socratic Tutor) untuk jenjang ${params.schoolLevel}:\n\nLangkah 1: Identifikasi dulu apa yang diketahui dan apa yang ditanyakan pada soalmu.\nLangkah 2: Untuk pecahan, pastikan penyebutnya sudah sama; untuk aljabar/turunan, tuliskan bentuk pangkatnya terlebih dahulu.\n\nCoba tuliskan langkah pertama atau angka yang ada di soalmu sekarang, nanti kita periksa bersama sampai ketemu jawabannya!`;
  }
  if (q.includes("ipa") || q.includes("gaya") || q.includes("newton") || q.includes("biologi") || q.includes("ekosistem")) {
    return `Pertanyaan Sains yang menarik! Mari kita pahami konsepnya pelan-pelan:\n\n1. Coba amati fenomena atau besaran yang terlibat (misalnya massa, percepatan, atau komponen biotik & abiotik).\n2. Hubungkan dengan hukum atau konsep dasarnya (contoh: Hukum II Newton $F = m \\times a$).\n\nMenurutmu, variabel mana yang menjadi penyebab dan mana yang menjadi akibat dari pertanyaanmu tadi?`;
  }
  if (q.includes("bahasa") || q.includes("paragraf") || q.includes("deskripsi") || q.includes("fiqih") || q.includes("adab")) {
    return `Mari kita susun idenya bersama!\n\nTips menulis atau merangkum materi:\n• Tentukan **1 gagasan utama** terlebih dahulu.\n• Tambahkan **2–3 kalimat pendukung** yang konkret (misalnya suasana nagari atau contoh nyata di sekolah).\n• Periksa penggunaan huruf kapital dan tanda baca.\n\nCoba ketik draf 2 kalimat pertamamu di sini, nanti EduBot bantu beri masukan!`;
  }

  return `Halo pelajar ${params.schoolName}! EduBot IV Koto siap membantumu memahami pelajaran secara bertahap.\n\nSupaya kamu benar-benar paham (bukan sekadar menyalin jawaban), coba kirimkan:\n1. Mata pelajaran & topik yang sedang dipelajari,\n2. Bagian mana yang masih terasa membingungkan, atau\n3. Percobaan jawabanmu sejauh ini.\n\nAyo kita bahas langkah demi langkah!`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const message = String(body.message || "").trim();
    const mode: "belajar" | "konseling" =
      body.mode === "konseling" ? "konseling" : "belajar";
    const schoolName = String(body.schoolName || "Sekolah di Kec. IV Koto");
    const schoolLevel = String(body.schoolLevel || "UMUM");

    if (!message) {
      return Response.json(
        { error: "Pesan tidak boleh kosong" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey.trim().length > 0) {
      try {
        const client = new GoogleGenAI({ apiKey });
        const systemInstruction =
          mode === "konseling"
            ? `Kamu adalah "EduBot IV Koto", asisten konseling sebaya dan edukasi anti-perundungan yang ramah, empatik, dan menjaga privasi siswa di ${schoolName} (jenjang ${schoolLevel}), Kecamatan IV Koto, Kabupaten Agam, Sumatera Barat. Jawablah dalam Bahasa Indonesia yang menenangkan, suportif, tidak menghakimi, dan arahkan siswa yang mengalami perundungan untuk melapor secara rahasia lewat fitur Safe-School (Mode Anonim Penuh) agar dibantu Guru BK.`
            : `Kamu adalah "EduBot IV Koto", tutor belajar Socratic untuk siswa jenjang ${schoolLevel} di ${schoolName}, Kecamatan IV Koto, Kabupaten Agam, Sumatera Barat. Jawablah dalam Bahasa Indonesia yang jelas dan hangat. JANGAN langsung memberikan jawaban final PR/soal secara instan; bimbing siswa memahami konsep langkah demi langkah dengan pertanyaan pemantik dan contoh dekat dengan kehidupan di Sumatera Barat.`;

        const interaction = await client.interactions.create({
          model: "gemini-4-hydrogen",
          system_instruction: systemInstruction,
          input: message,
          store: false,
        });

        if (interaction.output_text) {
          return Response.json({
            reply: interaction.output_text,
            provider: "gemini",
          });
        }
      } catch (geminiErr) {
        console.warn("Gemini fallback triggered:", geminiErr);
      }
    }

    const localReply = buildLocalEduBotReply({
      message,
      mode,
      schoolName,
      schoolLevel,
    });

    return Response.json({
      reply: localReply,
      provider: "local",
    });
  } catch (err) {
    return Response.json(
      { error: "Gagal memproses pesan EduBot", detail: String(err) },
      { status: 400 }
    );
  }
}
