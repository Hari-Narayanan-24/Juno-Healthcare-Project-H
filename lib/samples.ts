import { SampleCase } from "./types";

/**
 * One ready made demo case. It is optional: the main flow is the
 * user pasting or uploading their own letter. Every citation below
 * maps to real wording captured from Aviva's published Healthier
 * Solutions Terms and Conditions (GEN6842) in data/policies/.
 */
export const sampleCases: SampleCase[] = [
  {
    id: "aviva-priya",
    label: "Try the demo: knee claim denied as pre-existing",
    insurer: "Aviva Health UK",
    insurerHue: 15,
    persona: "Priya, 34 · Leeds · speaks Malayalam",
    letterText: `AVIVA HEALTH UK LIMITED
Healthier Solutions. Membership No. AV-2298-8841

Dear Ms Nair,

RE: Claim AV-88213. Outpatient MRI and physiotherapy, right knee
Date of treatment: 14 March 2026
Amount claimed: £1,860.00

Thank you for your recent claim. After reviewing your membership,
we are unable to pay this claim.

Your policy was taken out on 2 January 2024 on moratorium
underwriting terms. Under these terms, we do not cover treatment of
any pre-existing condition, or any related condition, if you had
symptoms of, medication for, diagnostic tests for, treatment for,
or advice about that condition in the five years before you joined
the policy.

Our clinical team has classified your knee condition as
pre-existing, and the claim has therefore been declined under the
Moratorium section of your Terms and Conditions.

If you disagree with this decision you may write to our Complaints
Department. You also have the right to refer your complaint to the
Financial Ombudsman Service.

Yours sincerely,
Claims Assessment Team
Aviva Health UK`,
    analysis: {
      insurer: "Aviva Health UK",
      plan: "Healthier Solutions (moratorium underwriting)",
      claimRef: "AV-88213",
      amount: "£1,860.00",
      amountNumber: 1860,
      denialReason:
        "Knee treatment classified as pre-existing under the Moratorium section of the Terms and Conditions.",
      verdict: "claimable",
      verdictReason:
        "Aviva's own moratorium wording only excludes a condition that had symptoms, medication, tests, treatment or advice in the five years before joining. The GP record shows the knee was first seen on 28 Feb 2026, well after cover began. On the policy's own definition this is a new condition, and the decline does not hold.",
      recoveryChance: 82,
      recoveryLabel: "Strong case. The moratorium wording has been misapplied",
      leverage: [
        {
          strength: "strongest",
          title: "No symptoms in the five year window, by their own definition",
          detail:
            "Aviva's moratorium only excludes a condition you had symptoms of, medication, tests, treatment or advice for in the five years before joining. Priya's GP record shows the knee was first presented on 28 Feb 2026, more than two years after cover began, with no prior history. That makes it a new condition on Aviva's own wording.",
          source: "Moratorium (mori), Terms and Conditions",
          quote:
            "We do not cover treatment of any pre-existing condition… if you had: symptoms of… that condition in the five years before you joined the policy.",
        },
        {
          strength: "strong",
          title: "Their own process requires a look at the GP history. Ask what they found",
          detail:
            "The same section says that on each mori claim Aviva will look at your medical history and may ask your GP whether the condition is new or pre-existing. If no GP information showing five year window symptoms was obtained, the classification is an assertion without the evidence their own process requires. ICOBS 8.1 bars unreasonable rejection on top of that.",
          source: "Moratorium (mori) · FCA ICOBS 8.1.1",
          quote:
            "…each time you make a claim we'll look at your medical history, and may ask for information from your GP, to understand if your symptom or condition is new or pre-existing.",
        },
        {
          strength: "supporting",
          title: "The Ombudsman route is free, and it sits in their own letter",
          detail:
            "Aviva's Terms set out the Financial Ombudsman Service route if you disagree with their response or they take more than eight weeks. The Ombudsman regularly overturns moratorium declines made without contemporaneous medical evidence.",
          source: "If you have any cause for complaint, T&Cs",
          quote:
            "If you disagree with our response or if we have not replied within eight weeks, you may be able to take your case to the Financial Ombudsman Service to investigate.",
        },
      ],
      suggestedOpening:
        "Ask them exactly what medical evidence from the five years before 2 January 2024 they relied on to call the knee pre-existing. Their own moratorium wording requires it.",
      mode: "sample",
    },
    debate: [
      {
        role: "coach",
        label: "Suggested opening",
        text: "Ask them to state the exact medical evidence used to classify your knee as pre-existing. Under their own moratorium wording it must be symptoms, medication, tests, treatment or advice from the five years before 2 Jan 2024. Don't accept a vague answer.",
        clause: "Moratorium (mori), their own T&Cs",
      },
      {
        role: "you",
        lang: "ml",
        original:
          "എന്റെ ക്ലെയിം നിരസിച്ചത് എന്ത് തെളിവിന്റെ അടിസ്ഥാനത്തിലാണ്? അഞ്ച് വർഷത്തിനുള്ളിലെ രേഖകൾ കാണിക്കാമോ?",
        text: "On what evidence was my claim declined? Can you show me any record of knee symptoms, medication, tests or advice from the five years before my cover started?",
        duration: "0:16",
      },
      {
        role: "rep",
        text: "Our clinical team reviewed the claim and determined the condition falls under your moratorium terms as pre-existing. That's the assessment on file.",
        duration: "0:11",
      },
      {
        role: "coach",
        label: "That's an assertion, not evidence. Press",
        text: "Their own terms say that on each mori claim they'll look at your medical history and may ask your GP whether it's new or pre-existing. Ask directly: did they obtain your GP records? Your GP letter shows first presentation on 28 Feb 2026 and nothing before.",
        clause: "Moratorium (mori) · ICOBS 8.1.1",
      },
      {
        role: "you",
        lang: "ml",
        original:
          "നിങ്ങൾ എന്റെ GP രേഖകൾ പരിശോധിച്ചോ? GP കത്ത് പ്രകാരം 2026 ഫെബ്രുവരി 28-നാണ് ആദ്യ ലക്ഷണം. അതിന് മുമ്പ് ഒന്നുമില്ല.",
        text: "Did you actually obtain my GP records? My GP letter confirms the first presentation was 28 February 2026, with no symptoms, medication or advice before that. Your own process says the claim must be assessed against that record.",
        duration: "0:19",
      },
      {
        role: "rep",
        text: "I understand. If you have a GP letter confirming first presentation, that would need a clinical re-review… I can log a formal reconsideration, but it can take up to 20 working days.",
        duration: "0:14",
      },
      {
        role: "coach",
        label: "They've moved. Now pin the timeline",
        text: "Good, reconsideration is on the table. Anchor it: get the complaint reference number today, and put the backstop on record. Their own terms give you the Financial Ombudsman if this isn't resolved fairly or within eight weeks.",
        clause: "If you have any cause for complaint, T&Cs",
      },
      {
        role: "you",
        lang: "ml",
        original:
          "ഇന്ന് തന്നെ പരാതി റഫറൻസ് നമ്പർ തരൂ. ന്യായമായി പരിഹരിച്ചില്ലെങ്കിൽ ഞാൻ Financial Ombudsman-നെ സമീപിക്കും.",
        text: "Please give me the complaint reference number today. If this isn't resolved fairly, I'll take it to the Financial Ombudsman Service, the route your own terms set out.",
        duration: "0:13",
      },
      {
        role: "rep",
        text: "That's noted. Your reference is CR-2214-K. I'm escalating this to a senior claims assessor with the GP letter flagged, marked for priority review within five working days. You'll receive written confirmation today.",
        duration: "0:16",
      },
      {
        role: "coach",
        label: "Strong position secured",
        text: "That's everything we came for: a formal reconsideration, a senior assessor, a reference number and a five day clock, with the Ombudsman held in reserve. End the call politely and save the recording.",
      },
    ],
    outcome: {
      status: "Claim reopened. Senior clinical re-review secured",
      recovered: "£1,860.00 back in scope",
      summary:
        "Aviva could not point to any five year window evidence behind the pre-existing classification, which their own Moratorium wording requires. Against the GP record showing first presentation on 28 Feb 2026, the decline fell apart. The rep logged formal reconsideration CR-2214-K, escalated to a senior claims assessor on a five working day clock, and the Financial Ombudsman route stays open.",
      nextSteps: [
        "Email the GP letter to Aviva's Complaints Department quoting reference CR-2214-K",
        "Diarise day 5. If no written outcome arrives, call again citing the priority commitment",
        "If the final response upholds the decline, refer it to the Financial Ombudsman Service. It's free and their own terms describe the route",
      ],
      appealLetter: `Dear Complaints Department,

Re: Claim AV-88213 · Complaint ref CR-2214-K · Membership AV-2298-8841

I am writing to formalise the reconsideration agreed by telephone today.

My claim for an outpatient MRI and physiotherapy (£1,860.00, treatment
dated 14 March 2026) was declined as pre-existing under the Moratorium
section of the Healthier Solutions Terms and Conditions. Your own
wording excludes a condition only where there were symptoms,
medication, diagnostic tests, treatment or advice in the five years
before I joined on 2 January 2024. My GP record confirms the first
presentation of any knee symptoms was 28 February 2026, with no prior
history. On your own definition, this is a new condition.

Your Terms also state that on each moratorium claim you will review
the medical history and may seek GP information. I ask that the claim
now be assessed against the enclosed GP letter and settled in full.
If I do not receive a fair final response, I will refer the matter to
the Financial Ombudsman Service as your Terms and Conditions set out.

Enclosed: GP letter confirming first presentation.

Yours faithfully,
Priya Nair`,
    },
  },
];

export function getSample(id: string | undefined) {
  return sampleCases.find((s) => s.id === id);
}

/**
 * The two insurers this build supports end to end. Their published
 * policy wording is captured in data/policies/ and ingested into the
 * vector store, so every claim is validated against the real text.
 */
export const ukInsurers = ["Aviva Health UK", "Bupa UK"];

export const insurerPolicies: Record<string, { id: string; label: string }> = {
  "Aviva Health UK": { id: "aviva", label: "Healthier Solutions Terms and Conditions" },
  "Bupa UK": { id: "bupa", label: "Bupa By You Policy Guide" },
};
