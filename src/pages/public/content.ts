import { DISCLAIMER, INFO_EMAIL, PUBLIC_SITE_NAME, SUPPORT_EMAIL } from '@/config/site'

export interface Section { heading: string; body?: string; bullets?: string[] }
export interface PageContent { eyebrow: string; heading: string; intro: string; sections: Section[]; related?: [string, string][]; cta?: boolean }

const n = PUBLIC_SITE_NAME

export const PAGES: Record<string, PageContent> = {
  '/membership': {
    eyebrow: 'Membership information', heading: 'Membership, explained clearly.',
    intro: 'This prototype illustrates a sample membership inquiry and onboarding path. It does not establish an active financial service, eligibility or an offer.',
    sections: [
      { heading: 'Eligibility and invitation', body: 'Eligibility criteria are not published here. This prototype makes no invitation or offer of membership.' },
      { heading: 'What happens next?', body: 'No application, membership decision, account opening or onboarding is available through this prototype.' },
      { heading: 'Inside the portal', bullets: ['A demonstration view of account activity, not a real account.', 'Prototype support messaging.', 'General portal guidance.'] },
      { heading: 'Does an inquiry open an account?', body: 'No. The prototype does not open accounts, accept funds or move money.' },
    ], related: [['About Us','/about'],['Help & Support','/support']],
  },
  '/about': {
    eyebrow: `About ${n}`, heading: 'A clearer view of financial decisions.',
    intro: `This public website and member portal are a working prototype for presenting financial information in a clear, considered way. They do not represent an available banking relationship or financial service.`,
    sections: [
      { heading: 'Purpose', body: 'The prototype explores how educational material can help people understand common financial topics before making decisions.' },
      { heading: 'Approach', body: 'Content is organized around clear explanations, practical questions and visible limitations rather than product promises.' },
      { heading: 'What this prototype includes', bullets: ['Educational overviews of common financial topics', 'A public-site layout and navigation example', 'A member-portal demonstration using non-financial prototype records'] },
      { heading: 'A prototype, stated plainly', body: `${DISCLAIMER} Product descriptions on this site are educational and do not indicate that services are available.` },
    ],
    related: [['Membership information', '/membership'], ['Security', '/security'], ['Private Wealth', '/services/wealth'], ['Contact', '/contact']], cta: true,
  },
  '/contact': {
    eyebrow: 'Contact', heading: 'We are here to help.',
    intro: 'Questions about the website, the member portal, or feedback on the prototype? Reach our team by email and we will respond as soon as we can.',
    sections: [
      { heading: 'Member portal support', body: `Email ${SUPPORT_EMAIL}. Signed-in members can also open a secure message from Help & Support inside the portal.` },
      { heading: 'General enquiries', body: `Email ${INFO_EMAIL} for partnership, press or general questions.` },
      { heading: 'Protect yourself', bullets: [`${n} will never ask for your password or one-time codes by email, text or phone.`, 'Only sign in at the official domain shown in your browser address bar.', 'If something looks suspicious, stop and contact us directly.'] },
    ],
    related: [['Security', '/security'], ['Accessibility', '/accessibility']],
  },
  '/security': {
    eyebrow: 'Security education', heading: 'Practical security guidance.',
    intro: 'General considerations for protecting sign-in information and recognizing suspicious requests. This prototype is not a financial service.',
    sections: [
      { heading: 'Protect your sign-in', bullets: ['Use a unique password for each financial provider', 'Enable multifactor authentication where the provider supports it', 'Never share passwords, PINs or one-time codes'] },
      { heading: 'Verify before you act', bullets: ['Check the full website address before signing in', 'Be cautious of urgent requests to move money or share information', 'Use contact details published on the provider’s official website'] },
      { heading: 'Website support', body: `For technical issues with this prototype, contact ${SUPPORT_EMAIL}. Do not include passwords or sensitive financial information.` },
    ],
    related: [['Privacy', '/privacy'], ['Contact', '/contact']],
  },
  '/privacy': {
    eyebrow: 'Legal', heading: 'Privacy Policy',
    intro: `This policy explains how the ${n} prototype handles information. Because this is a demonstration, please do not submit sensitive personal or financial information.`,
    sections: [
      { heading: 'Information we collect', bullets: ['Account details you provide when registering (such as name and email)', 'Messages you send through the support centre', 'Basic usage analytics that help us improve the site'] },
      { heading: 'How we use it', bullets: ['To provide sign-in and portal features', 'To respond to support requests', 'To understand and improve the experience'] },
      { heading: 'Sharing', body: 'We do not sell personal information. Service providers that host the site, authentication and analytics process data on our behalf.' },
      { heading: 'Your choices', body: `You may request access to or deletion of your information by emailing ${SUPPORT_EMAIL}.` },
    ],
    related: [['Terms', '/terms'], ['Disclosures', '/disclosures']],
  },
  '/terms': {
    eyebrow: 'Legal', heading: 'Terms of Use',
    intro: `By using the ${n} website or member portal you agree to these terms.`,
    sections: [
      { heading: 'Prototype service', body: `${DISCLAIMER} Nothing on this site is an offer of credit, deposit, investment or any regulated financial product.` },
      { heading: 'Acceptable use', bullets: ['Use the portal only for lawful, personal purposes', 'Do not attempt to access accounts or data that are not yours', 'Do not submit real sensitive financial information'] },
      { heading: 'No advice', body: 'Content is general education only and is not financial, legal, tax or investment advice.' },
      { heading: 'Changes', body: 'We may update these terms as the prototype evolves. Continued use means you accept the current version.' },
    ],
    related: [['Privacy', '/privacy'], ['Disclosures', '/disclosures']],
  },
  '/disclosures': {
    eyebrow: 'Legal', heading: 'Important Disclosures',
    intro: 'Please read these disclosures carefully.',
    sections: [
      { heading: 'Not a chartered bank', body: `${n} is a demonstration prototype. It is not a chartered bank, credit union, broker-dealer or investment adviser and holds no banking charter.` },
      { heading: 'No deposit insurance', body: 'Nothing on this site is FDIC or NCUA insured. No deposits are accepted.' },
      { heading: 'No real money movement', body: 'Balances or activity shown in the portal come only from records in the prototype database. No funds are transferred, held or lent.' },
      { heading: 'Educational content', body: 'Product pages describe how financial products commonly work. They do not quote rates, terms or eligibility.' },
    ],
    related: [['Terms', '/terms'], ['Privacy', '/privacy']],
  },
  '/accessibility': {
    eyebrow: 'Accessibility', heading: 'Built for everyone.',
    intro: `${n} aims to meet WCAG 2.1 AA guidelines so that every visitor can use the site and portal comfortably.`,
    sections: [
      { heading: 'What we do', bullets: ['Semantic headings and landmarks for screen readers', 'Keyboard-accessible navigation and forms', 'Colour contrast designed around our Royal Blue and Gold palette', 'Descriptive text alternatives for meaningful images'] },
      { heading: 'Feedback', body: `If any part of the experience is difficult to use, email ${SUPPORT_EMAIL} and tell us how we can improve.` },
    ],
    related: [['Contact', '/contact']],
  },
  '/loans': {
    eyebrow: 'Borrow with clarity', heading: 'Lending, explained before you apply.',
    intro: 'Explore how common lending products work, what to prepare, and the questions worth asking before you borrow.',
    sections: [
      { heading: 'Personal loans', body: 'Fixed-amount borrowing for planned expenses, repaid over a set term.' },
      { heading: 'Auto loans', body: 'Vehicle financing where the vehicle typically secures the loan.' },
      { heading: 'Credit cards', body: 'Revolving credit for everyday spending, best used with a plan to pay in full.' },
      { heading: 'Before you borrow', bullets: ['Know your budget and monthly capacity', 'Compare total cost, not just the monthly payment', 'Understand fees, term length and what happens if a payment is late'] },
    ],
    related: [['Personal Loans', '/loans/personal'], ['Auto Loans', '/loans/auto'], ['Credit Cards', '/credit-cards']], cta: true,
  },
  '/loans/personal': {
    eyebrow: 'Personal loans', heading: 'Make room for what matters most.',
    intro: 'A personal loan provides a lump sum repaid in fixed instalments. Here is what to understand before considering one.',
    sections: [
      { heading: 'Common uses', bullets: ['Consolidating higher-cost balances', 'Home improvements', 'Major planned purchases or life events'] },
      { heading: 'What lenders usually review', bullets: ['Income and employment', 'Credit history', 'Existing debt obligations'] },
      { heading: 'Availability', body: `Applications are not available in this prototype. ${n} does not offer or quote loan rates.` },
    ],
    related: [['Loans overview', '/loans'], ['Auto Loans', '/loans/auto']], cta: true,
  },
  '/loans/auto': {
    eyebrow: 'Auto loans', heading: 'Get moving with a confident plan.',
    intro: 'Auto financing spreads the cost of a vehicle over time. Planning ahead helps you negotiate with confidence.',
    sections: [
      { heading: 'Plan your purchase', bullets: ['Set a total budget including insurance and maintenance', 'Consider the down payment and loan term together', 'Shorter terms usually mean less total interest'] },
      { heading: 'Documents to gather', bullets: ['Proof of identity and income', 'Vehicle details or purchase agreement', 'Insurance information'] },
      { heading: 'Availability', body: `Applications are not available in this prototype. ${n} does not offer or quote loan rates.` },
    ],
    related: [['Loans overview', '/loans'], ['Personal Loans', '/loans/personal']], cta: true,
  },
  '/credit-cards': {
    eyebrow: 'Credit cards', heading: 'Flexible spending, used wisely.',
    intro: 'A credit card is a revolving line of credit. Used thoughtfully, it can simplify spending and build credit history.',
    sections: [
      { heading: 'Good habits', bullets: ['Pay the full statement balance when possible', 'Keep utilisation comfortably below your limit', 'Review statements and alerts regularly'] },
      { heading: 'Understanding terms', bullets: ['Annual percentage rate (APR) and grace periods', 'Annual, foreign transaction and late fees', 'How rewards programmes are earned and redeemed'] },
      { heading: 'Availability', body: `${n} does not issue credit cards in this prototype.` },
    ],
    related: [['Loans overview', '/loans'], ['Security', '/security']], cta: true,
  },
  '/retirement': {
    eyebrow: 'Retirement & 401(k)', heading: 'Invest in the future you are building.',
    intro: 'Retirement planning is a long game. These fundamentals help you ask better questions of a qualified adviser.',
    sections: [
      { heading: '401(k) fundamentals', bullets: ['Employer-sponsored plans may include matching contributions', 'Contributions can be pre-tax or Roth, depending on the plan', 'Annual contribution limits are set by the IRS'] },
      { heading: 'Long-term habits', bullets: ['Start early and contribute consistently', 'Diversify according to your time horizon', 'Revisit your plan at major life events'] },
      { heading: 'Important', body: 'This is general education, not investment advice. Consult a licensed professional for guidance on your situation.' },
    ],
    related: [['Investments', '/services/investments'], ['Private Wealth', '/services/wealth']], cta: true,
  },
}
