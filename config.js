// config.js - settings you can change safely.
const EXAM_CONFIG = {
  examName: "Web Development and Computer Knowledge Examination",
  organisation: "Online Examination Portal",

  durationMinutes: 20,     // exam length. You can use 0.5 for a 30-second timer test.
  questionsPerExam: 20,    // how many questions are picked from the question bank
  passPercent: 60,         // minimum percentage needed to PASS and get a certificate

  backend: {
    provider: "supabase",
    supabaseUrl: "https://uflzrfxllhxfibpvnuth.supabase.co",      // change to "supabase" after finishing the setup in section 6
    supabaseAnonKey: "sb_publishable_M0WRjd1VVcJXroRYBbM4XA_IVWzkSGR",       // for example: https://abcdxyz.supabase.co
    // ONLY the public "anon" key. Never put a secret / service_role key here.
  }
};
