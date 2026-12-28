import { DISCLAIMER, INFO_EMAIL, SITE_NAME, SUPPORT_EMAIL } from '@/config/site'

export interface Section { heading: string; body?: string; bullets?: string[] }
export interface PageContent { eyebrow: string; heading: string; intro: string; sections: Section[]; related?: [string, string][]; cta?: boolean }

const n = SITE_NAME

export const PAGES: Record<string, PageContent> = {
  '/faq': {
    eyebrow: 'Member help', heading: 'Frequently asked questions',
    intro: 'Find help with signing in, reviewing your accounts and reaching the member care team.',
    sections: [
      { heading: 'Sign-in · How do I reset my password?', body: 'Select Forgot password on the sign-in page. Open the most recent email in the same browser you used to request it. If the link has expired or was already used, request a new one. Complete the authenticator check if prompted.' },
      { heading: 'Settings · How do I change my registered email?', body: 'Sign in and open Account Settings. Confirm the new address and complete the verification steps shown. A contact address does not change your sign-in email. If you cannot access your old inbox, request identity review through member support.' },
      { heading: 'Accounts · Why is my balance unavailable?', body: 'An unavailable balance is not a zero balance. Retry the account view. If the issue continues, send support the time of the error and the last four digits of the account only.' },
      { heading: 'Activity · How do I find a transaction?', body: 'Open Transactions and select an account. Narrow the date range or filter by status. Pending activity has not settled. Evermont Credits are separate from withdrawable funds.' },
      { heading: 'Messages · How do I continue a conversation?', body: 'Sign in and open Messages. Choose the existing conversation to read replies or follow up. If delivery is interrupted, check the conversation before retrying your message.' },
      { heading: 'Security · What should I never share?', body: 'Keep your password, verification codes and recovery links private. If you see an unfamiliar change, contact support promptly using the portal. Use Contact Us if you cannot sign in.' },
    ],
    related: [['Reset password', '/forgot-password'], ['Open messages', '/support'], ['Contact Us', '/contact']],
  },
  '/membership': {
    eyebrow: 'Private Wealth Membership', heading: 'EVERMONT IS NOT FOR EVERYONE.',
    intro: 'Our membership is designed for eligible individuals who value discretion, responsible financial relationships, and a distinguished private wealth banking experience.',
    sections: [
      { heading: 'Eligibility and invitation', body: 'Tell the team about your interest. Staff may request additional information before considering an invitation. An inquiry or portal registration does not establish eligibility.' },
      { heading: 'What happens next?', body: 'If invited, you may submit a membership application. Approval is a separate decision before onboarding. An invitation does not guarantee acceptance.' },
      { heading: 'Inside the portal', bullets: ['Review your own account activity and recent activity reports.', 'Continue private conversations with member support.', 'Use EVERMONT AI for general portal guidance.'] },
      { heading: 'Does an inquiry open an account?', body: 'No. It opens a conversation with our team and does not create a banking account or transfer funds.' },
    ], related: [['About Us','/about'],['Help & Support','/support']], cta: true,
  },
  '/open-account': {
    eyebrow: 'Membership', heading: 'Continue to the official member portal.',
    intro: 'Account opening and member sign-in are handled in EVERMONT’s separate member portal. The public website does not collect banking credentials or sensitive financial information.',
    sections: [
      { heading: 'A separate, secure experience', body: 'Continue to the official member portal to review its current registration and onboarding workflow. Eligibility and account availability are subject to the portal’s verified terms.' },
      { heading: 'Before you continue', bullets: ['Confirm the address is app.evermontcredit.online.', 'Never share your password or one-time sign-in code with anyone.', 'Do not submit sensitive financial details through public website forms.'] },
    ], related: [['Membership information', '/membership'], ['Security', '/security']], cta: true,
  },
  '/resources': {
    eyebrow: 'Financial resources', heading: 'Clear information for considered decisions.',
    intro: 'Explore general financial education across everyday money, borrowing, retirement planning, security and digital assets. This material is educational and does not replace advice from a qualified professional.',
    sections: [
      { heading: 'Borrowing and credit', body: 'Learn about common personal and auto loan considerations, credit card terms and questions to ask before borrowing.' },
      { heading: 'Saving and retirement', body: 'Review savings fundamentals and general retirement planning concepts, including 401(k) basics.' },
      { heading: 'Digital assets and security', body: 'Understand volatility, custody considerations, account security and common fraud warning signs.' },
      { heading: 'Important', body: `${DISCLAIMER} Educational content is not financial, legal, tax or investment advice.` },
    ], related: [['Loans & credit', '/loans'], ['Retirement', '/retirement'], ['Digital assets', '/services/digital-assets'], ['Security', '/security']],
  },
  '/transfers-payments': {
    eyebrow: 'Payments and transfers', heading: 'Know what to review before moving money.',
    intro: 'This public guide covers general payment and transfer considerations. It does not initiate transactions or confirm availability of any particular payment service.',
    sections: [
      { heading: 'Review the details', bullets: ['Confirm the recipient and destination information independently.', 'Understand any timing, fees or limits before authorizing a transaction.', 'Use only the official member portal for account-specific actions.'] },
      { heading: 'Stay alert to fraud', body: 'Be cautious of urgent payment requests and never share passwords or one-time codes. Contact the intended recipient using a known, trusted channel.' },
      { heading: 'Availability', body: 'The public website does not move money. Sign in to the separate member portal to review its available services and terms.' },
    ], related: [['Security', '/security'], ['Contact', '/contact']],
  },
  '/mortgages': {
    eyebrow: 'Home financing education', heading: 'Understand the questions before a home loan.',
    intro: 'This page offers general mortgage education only. It does not represent an EVERMONT mortgage product, application, rate quote or approval.',
    sections: [
      { heading: 'Common mortgage terms', bullets: ['Principal and interest are components of a mortgage payment.', 'Taxes, insurance, fees and other costs can affect the total payment.', 'Loan terms, eligibility and rates vary by lender and borrower.'] },
      { heading: 'Questions to ask a lender', bullets: ['What is the total cost over the full term?', 'Which closing costs and fees apply?', 'How are rate changes and payment schedules handled?'] },
      { heading: 'Availability', body: `${SITE_NAME} does not advertise or quote mortgage products through this prototype. Consult a qualified lender about your circumstances.` },
    ], related: [['Loans & credit', '/loans'], ['Financial resources', '/resources']],
  },
  '/about': {
    eyebrow: `About ${n}`, heading: 'Private Wealth Banking, Defined by Trust and Exclusivity.',
    intro: `${n} is a digital banking and private-wealth experience designed around discretion, clarity and long-term relationships. This website and member portal are a working prototype that demonstrates how that experience could feel.`,
    sections: [
      { heading: 'Our mission', body: 'To provide a secure, professional member experience guided by integrity, responsible service and a commitment to excellence.' },
      { heading: 'Our vision', body: 'Long-term member relationships built on trust, discretion and technology that makes financial information easier to understand.' },
      { heading: 'Our philosophy', body: 'We believe financial services should be calm, transparent and personal. Every screen is designed to explain before it asks, and to put your goals at the centre of the conversation.' },
      { heading: 'What we stand for', bullets: ['Discretion and respect for your privacy', 'Plain-language explanations, no hidden surprises', 'Security designed into every interaction', 'Education first: we explain products rather than pressure you into them'] },
      { heading: 'A prototype, stated plainly', body: `${DISCLAIMER} Product descriptions on this site are educational and illustrate a future service.` },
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
    eyebrow: 'Security', heading: 'Your security is our standard.',
    intro: `Security is designed into ${n} from the first sign-in. Here is how the prototype protects access and what you can do to stay safe.`,
    sections: [
      { heading: 'How we protect access', bullets: ['Encrypted connections (HTTPS) across the site and portal', 'Authenticated sessions with automatic expiry', 'Account activation checks before sensitive features are enabled', 'Row-level data access controls so members only see their own records'] },
      { heading: 'Fraud awareness', bullets: ['We never request passwords, PINs or one-time codes', 'Be wary of urgent requests to move money or share information', 'Check that links point to our official domain before signing in'] },
      { heading: 'Report a concern', body: `If you believe your sign-in details have been exposed, reset your password immediately and email ${SUPPORT_EMAIL}.` },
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
