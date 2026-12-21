import { validate } from './model.ts'
export const topics = ['Renewals', 'Cancellation', 'Returns', 'Refunds & fees', 'Other terms'] as const
export type Topic = (typeof topics)[number]
export type Citation = { line: number; start: number; quote: string }
export type Finding = Citation & {
  id: string
  topic: Topic
  title: string
  summary: string
  review: boolean
  note?: string
  context?: Citation
}
interface Meaning {
  topic: Topic
  title: string
  summary: string
  review?: boolean
  note?: string
}
const [renew, cancel, returns, fees, terms] = topics
const triggers: [Topic, RegExp, string][] = [
  [
    renew,
    /\b(?:auto[- ]?renew\w*|renew(?:s|ed|ing|als?)?|recurring (?:charges?|payments?|billing)|free trial|trial period|automatically (?:convert|billed|charged|continue)\w*|automatic (?:payment|extension)|verlängert|verlängerung|probeabo)\b/i,
    'Check whether the plan continues on its own, when charges start and what stops them.',
  ],
  [
    cancel,
    /\b(?:cancel\w*|terminat(?:e|ed|es|ion|ing)|notice period|end (?:your|the) (?:membership|subscription)|opt[- ]out|withdrawal|kündig\w*|widerruf\w*|stornier\w*)\b/i,
    'Check who can end the agreement, how to give notice and when cancellation takes effect.',
  ],
  [
    returns,
    /\b(?:returns?|returned|returning|returnable|exchange[s]?|final[- ]sale|sales? (?:are|is) final|restocking|rückgab\w*|rücksend\w*|umtausch)\b/i,
    'Check which items qualify, the time limit and any shipping or packaging conditions.',
  ],
  [
    fees,
    /\b(?:refund\w*|non[- ]?refundable|fees?|surcharge\w*|store credit|penalt(?:y|ies)|price (?:change|increase)\w*|erstattung\w*|gebühr\w*)\b/i,
    'Check what you may pay or get back, what triggers the charge and whether limits apply.',
  ],
  [
    terms,
    /\b(?:arbitrat\w*|disputes?|jurisdiction|governing law|class action|waive\w*|liabilit\w*|indemn\w*|warrant(?:y|ies)|revocabl\w*|perpetual licen[cs]e|(?:modify|changes?|amend|update) (?:to )?(?:these |the |our )?(?:terms|agreement|prices?|conditions)|different terms|without (?:prior )?notice|suspend\w*|agree to (?:the|these|our) terms|haftung|gerichtsstand)\b/i,
    'Read the exact conditions to see what the company or customer can do and which limits apply.',
  ],
]
function fallback(s: string): Meaning | undefined {
  const found = triggers.filter(([, re]) => re.test(s))
  if (!found.length) return
  if (/\bcancel(?:lation)?\b/i.test(s) && /\bbefore\b/i.test(s))
    found.sort(([a], [b]) => Number(b === cancel) - Number(a === cancel))
  const [topic, , question] = found[0]
  let title: string = topic
  let summary = question
  if (/\barbitration\b/i.test(s)) {
    title = 'Arbitration'
    summary =
      'Arbitration means a private decision maker hears a dispute. Check which disputes it covers and whether you can opt out.'
  } else if (/\bclass action\b/i.test(s)) {
    title = 'Class actions'
    summary =
      'A class action lets people bring similar claims together. Check whether this clause limits that option.'
  } else if (/\bliability\b/i.test(s)) {
    title = 'Limits on responsibility'
    summary = 'Check which losses the company covers and whether it sets a maximum payment.'
  } else if (/\bindemn\w*/i.test(s)) {
    title = 'Covering losses'
    summary =
      'Indemnity can mean covering someone else’s costs. Check who pays and in what circumstances.'
  } else if (/\b(?:governing law|jurisdiction)\b/i.test(s)) {
    title = 'Law and location'
    summary = 'Check which rules the contract names and where a dispute could be heard.'
  } else if (/\b(?:free trial|trial period)\b/i.test(s)) {
    title = 'Trial terms'
    summary = 'Check what happens when the trial ends, including any charge and how to avoid it.'
  } else if (/\bdifferent terms\b/i.test(s)) {
    title = 'Possible exceptions'
    summary = 'The usual terms may not apply to everyone. Check who or what this exception covers.'
  } else if (/\b(?:except|unless|different terms|subject to|only if|excluding)\b/i.test(s))
    title = topic === terms ? 'Possible exceptions' : topic + ' conditions'
  return {
    topic,
    title,
    summary,
    review: true,
    note: 'Check the original wording. This passage does not match a simple rule.',
  }
}

// Each pattern covers the entire sentence. A partial match never authorizes a paraphrase.
// Captured amounts, units, conditions and triggering events come from the cited passage.
function explain(s: string): Meaning | undefined {
  let m: RegExpMatchArray | null
  const direct = (topic: Topic, title: string, summary: string): Meaning => ({ topic, title, summary })
  const x = s
    .replace(/\s+/g, ' ')
    .replace(/[.]$/, '')
    .replace(/^(?:[•*-] |\d+[.)] )/, '')
    .replace(
      /^(?:cancellation|returns?|automatic renewal|refunds?|billing|renewal)(?: policy)?:\s+/i,
      '',
    )
    .replace(/^this (subscription|membership|plan|contract)\b/i, 'The $1')
  if (
    /^(?:no (?:automatic renewal|auto[- ]?renewal)|we (?:will not|do not|don’t|won't|won’t) automatically renew (?:your|the) (?:membership|plan|subscription))$/i.test(
      x,
    )
  )
    return direct(renew, 'No automatic renewal', 'The plan won’t renew on its own.')
  if (/^(?:all )?sales are final$/i.test(x))
    return {
      topic: returns,
      title: 'Final sale',
      summary:
        'The seller describes purchases as final. Check the return and refund rules for any exceptions.',
      review: true,
      note: 'This wording does not spell out which remedies are excluded.',
    }
  if (
    /^(?:no returns or exchanges|returns and exchanges are not (?:accepted|allowed|permitted))$/i.test(
      x,
    )
  )
    return direct(returns, 'No returns', 'This clause rules out both returns and exchanges.')
  if (
    (m = x.match(
      /^you (?:cannot|may not|can’t|can't) return (opened|used|worn|custom|customized|personalized|sale|clearance|final[- ]sale|digital|perishable) (items|products|goods)$/i,
    ))
  )
    return direct(returns, 'Return exclusions', 'You can’t return ' + m[1] + ' ' + m[2] + '.')
  if (
    (m = x.match(
      /^(?:returns must be (made|initiated|requested|received|postmarked)|returned (?:items|products) must be (received|postmarked)) within (\d{1,4} (?:calendar |business |working )?(?:days?|weeks?|months?)) (of|after|from) (purchase|delivery|receipt|shipment)$/i,
    ))
  ) {
    const step: Record<string, string> = {
      made: 'Make your return',
      initiated: 'Start the return',
      requested: 'Request a return',
      received: 'The return must arrive',
      postmarked: 'The return must be postmarked',
    }
    return direct(
      returns,
      'Return window',
      step[(m[1] || m[2]).toLowerCase()] + ' within ' + m[3] + ' ' + m[4] + ' ' + m[5] + '.',
    )
  }
  if (
    (m = x.match(
      /^if you (?:do not|don't|don’t) cancel before (?:the|your) (?:free )?trial ends,? you will be charged ([$€£]\d{1,5}(?:[.,]\d\d)?)( per month| per year| monthly| annually| every month| every year)?$/i,
    ))
  )
    return direct(
      renew,
      'Trial becomes paid',
      'If you don’t cancel before the trial ends, you’ll pay ' + m[1] + (m[2] || '') + '.',
    )
  if (
    (m = x.match(
      /^cancellations? must (?:occur|be (received|submitted|requested|made)) (at least )?(\d{1,3} (?:hours?|(?:business |working |calendar )?days?|weeks?|months?)) (?:before|prior to) ((?:the |your )?(?:next )?(?:renewal(?: date)?|billing date))$/i,
    ))
  ) {
    const subject =
      m[1]?.toLowerCase() === 'received'
        ? 'Your cancellation must reach the company '
        : m[1]?.toLowerCase() === 'requested'
          ? 'Request cancellation '
          : m[1]?.toLowerCase() === 'submitted'
            ? 'Submit your cancellation '
            : 'Cancel '
    return direct(
      cancel,
      'Cancellation deadline',
      subject + (m[2] || '') + m[3] + ' before ' + m[4] + '.',
    )
  }
  if (
    (m = x.match(
      /^(?:no refunds|refunds are not (?:provided|issued|available)) (except (?:for|in the case of) (?:defective (?:items|products)|damaged (?:items|products)|duplicate charges|billing errors))$/i,
    ))
  )
    return direct(
      fees,
      'Refund exceptions',
      'The seller rules out refunds ' + m[1] + '. Check how to request an exception.',
    )
  if (
    (m = x.match(
      /^you (?:can|may) (only )?return (?:items|goods|products) (only )?if they are (unused|unopened|unworn)( and in (?:their|the) original packaging)?$/i,
    )) &&
    (m[1] || m[2])
  )
    return direct(
      returns,
      'Return conditions',
      'To qualify for a return, items must be ' + m[3] + (m[4] || '') + '.',
    )
  if (
    (m = x.match(
      /^(?:your |the )?(subscriptions?|memberships?|plans?|contracts?) (?:will |shall )?(?:automatically renews?|renews? automatically|auto[- ]?renews?)(?: (monthly|annually|yearly|weekly|every month|every year|on a monthly basis))? (?:unless (?:cancelled|canceled|you cancel)|until (?:cancelled|canceled|you cancel))$/i,
    ))
  )
    return direct(
      renew,
      'Automatic renewal',
      'The ' +
        m[1].toLowerCase().replace(/s$/, '') +
        ' renews on its own' +
        (m[2] ? ' ' + m[2].toLowerCase() : '') +
        ' until canceled.',
    )
  if (
    (m = x.match(
      /^(?:your |the )?(subscriptions|memberships|plans|contracts) (?:will )?(?:automatically renew|renew automatically|auto[- ]?renew)( monthly| yearly| annually| every month| every year)?$/i,
    ))
  )
    return direct(
      renew,
      'Automatic renewal',
      'These ' + m[1].toLowerCase() + ' renew on their own' + (m[2] || '') + '.',
    )
  if (
    (m = x.match(
      /^(?:you must |please )?cancel(?: your (?:membership|plan|subscription))? (at least )?(\d{1,4} (?:hours?|(?:business |calendar )?days?|weeks?|months?)) before ((?:(?:your|the) )?(?:next )?(?:billing date|renewal(?: date)?|end of (?:your|the) (?:free )?trial)) to (avoid (?:being charged|charges|renewal)|prevent renewal)$/i,
    ))
  )
    return direct(
      cancel,
      'Cancellation deadline',
      'To ' + m[4] + ', cancel ' + (m[1] || '') + m[2] + ' before ' + m[3] + '.',
    )
  if (
    (m = x.match(
      /^you (?:can|may) cancel(?: your (?:subscription|membership|plan))?( at any time| anytime)? by (?:visiting|going to|accessing|using) (?:your |the )?(account settings|billing settings|account dashboard|customer portal|app|website)$/i,
    ))
  )
    return direct(
      cancel,
      'How to cancel',
      'You can cancel' + (m[1] ? ' at any time' : '') + ' through ' + m[2] + '.',
    )
  if (
    (m = x.match(
      /^(?:you (?:may|can|must) )?(?:cancel(?: your (?:membership|subscription|plan))?|request cancellation) (?:by (?:emailing|contacting)|via) (?:our )?(customer (?:support|service)|support|email)(?: at ([a-z0-9._+-]{1,60}@[a-z0-9.-]{1,60}\.[a-z]{2,12}))?$/i,
    ))
  )
    return direct(
      cancel,
      'How to cancel',
      'To request cancellation, use ' + m[1] + (m[2] ? ' at ' + m[2] : '') + '.',
    )
  if (
    (m = x.match(
      /^(?:items|products|goods) must be returned (unused|unopened|unworn)(?: and)? in (?:their |the )?original packaging$/i,
    ))
  )
    return direct(
      returns,
      'Item condition',
      'Send items back ' + m[1] + ' and in their original packaging.',
    )
  if (
    (m = x.match(
      /^(?:you (?:may|can) return|we accept returns of) (items|products|goods) within (\d{1,3} (?:business |working |calendar )?days?) (of|after|from) (purchase|delivery|receipt),? (?:provided (?:that )?|if )they are (unused|unopened|unworn)( and in (?:the|their) original packaging)?$/i,
    ))
  )
    return direct(
      returns,
      'Return conditions',
      'You can return ' +
        m[1] +
        ' within ' +
        m[2] +
        ' ' +
        m[3] +
        ' ' +
        m[4] +
        ' if they are ' +
        m[5] +
        (m[6] || '') +
        '.',
    )
  if (
    (m = x.match(
      /^(?:we |the (?:company|provider) )(?:may|reserve(?:s)? the right to) (terminate|suspend) your (account|membership|access|subscription)( at any time)?( without (?:prior )?notice)?$/i,
    ))
  )
    return direct(
      terms,
      'Account restrictions',
      'The company says it can ' +
        (m[1].toLowerCase() === 'suspend' ? 'suspend' : 'end') +
        ' your ' +
        m[2] +
        (m[3] || '') +
        (m[4] ? ' without warning you first' : '') +
        '.',
    )
  if (
    (m = x.match(
      /^(?:the |your )?(?:free )?trial (?:will )?(?:automatically )?(?:convert|converts|turns) (?:into|to) a paid (?:subscription|plan|membership) (?:after|in) (\d{1,3} (?:days?|weeks?|months?))( unless you cancel(?: before (?:it ends|the trial ends))?)?$/i,
    ))
  )
    return direct(
      renew,
      'Trial becomes paid',
      'The trial becomes a paid plan after ' + m[1] + (m[2] || '') + '.',
    )
  if (
    (m = x.match(
      /^(?:the |your )?(subscription|membership|plan) (?:will )?(?:automatically renews?|renews? automatically|auto[- ]?renews?)( monthly| yearly| annually| every month| every year)? unless (?:you cancel(?: it)?|cancelled|canceled) (at least )?(\d{1,4} (?:hours?|days?|weeks?|months?)) before ((?:the |your )?(?:next billing date|renewal date|renewal|end of (?:the |your )?current (?:billing )?(?:period|term|cycle)))$/i,
    ))
  )
    return direct(
      renew,
      'Renewal and cancellation',
      'The ' +
        m[1].toLowerCase() +
        ' renews automatically' +
        (m[2] || '') +
        '. To prevent this, cancel ' +
        (m[3] || '') +
        m[4] +
        ' before ' +
        m[5] +
        '.',
    )
  if (
    (m = x.match(
      /^you have (\d{1,4} (?:business |working |calendar )?(?:days?|weeks?|months?))( (?:from|after) (?:purchase|delivery|receipt|the date of (?:purchase|delivery)))? to return (your (?:order|items?|purchase)|the (?:items?|product)|(?:unused |unopened )?items)( (?:from|after) (?:purchase|delivery|receipt))?$/i,
    )) &&
    !(m[2] && m[4])
  )
    return direct(
      returns,
      'Return window',
      'You have ' +
        m[1] +
        (m[2] || m[4] || '') +
        ' to return ' +
        m[3] +
        '.' +
        (!m[2] && !m[4] ? ' Check when the period starts.' : ''),
    )
  if (
    (m = x.match(
      /^(?:your |the )?(membership|subscription|plan|contract) (?:will |shall )?(?:automatically renews?|renews? automatically|auto[- ]?renews?)(?: (every (?:\d{1,3} )?(?:days?|weeks?|months?|years?)|monthly|annually|yearly|weekly|each month|each year|on a monthly basis))?(?: (?:at a rate of|for|at) ([$£€]\s?\d{1,6}(?:[.,]\d{1,2})?|\d{1,6}(?:[.,]\d{1,2})? (?:EUR|USD|GBP)))?( unless you cancel(?: it)?)?$/i,
    ))
  ) {
    const [, subject, cycle, price, condition] = m
    return direct(
      renew,
      'Automatic renewal',
      'Your ' +
        subject.toLowerCase() +
        ' renews on its own' +
        (cycle ? ' ' + cycle.toLowerCase() : '') +
        (price ? ' for ' + price : '') +
        (condition ? ' unless you cancel' : '') +
        '.',
    )
  }
  if (
    /^(?:the |your )?(?:plan|subscription|membership|contract) (?:does not|will not|doesn’t|doesn't|won't|won’t) (?:automatically renew|renew automatically|auto[- ]?renew)$/i.test(
      x,
    ) ||
    /^auto(?:matic)?[- ]?renewal is (?:disabled|off)$/i.test(x)
  )
    return direct(renew, 'No automatic renewal', 'The plan won’t renew on its own.')
  if (
    (m = x.match(
      /^(?:your |the )?(?:free )?trial (?:will )?(?:automatically )?(?:convert|converts|turns) (?:into|to) a paid (?:subscription|plan|membership)( unless you cancel(?: before (?:it ends|the trial ends))?)?$/i,
    ))
  )
    return direct(renew, 'Trial becomes paid', 'The trial turns into a paid plan' + (m[1] || '') + '.')
  if (
    (m = x.match(
      /^(?:to (?:avoid|prevent) (?:renewal|being charged|the next charge),? )?(?:you must |you (?:need to|have to) |please )?cancel(?: your (?:membership|plan|subscription))? (at least )?(\d{1,4} (?:hours?|(?:business |calendar |working )?days?|weeks?|months?)) (?:prior to|before) ((?:(?:your|the) )?(?:next )?(?:billing date|renewal(?: date)?|billing cycle|trial end(?: date)?|end of (?:the|your) (?:free )?trial))$/i,
    ))
  ) {
    return direct(
      cancel,
      'Cancellation deadline',
      'Cancel ' + (m[1] || '') + m[2] + ' before ' + m[3] + '.',
    )
  }
  if (
    (m = x.match(
      /^(?:you may |you can )?cancel(?: your (?:subscription|membership|plan))?( at any time| anytime)? (?:from|in|through|via) (?:your |the )?(account settings|billing settings|account dashboard|customer portal|app|website)$/i,
    ))
  )
    return direct(
      cancel,
      'How to cancel',
      'You can cancel' + (m[1] ? ' at any time' : '') + ' through ' + m[2] + '.',
    )
  if (
    /^(?:you may|you can) cancel(?: your (?:subscription|membership|plan))? (?:at any time|anytime)$/i.test(
      x,
    )
  )
    return direct(
      cancel,
      'When to cancel',
      'You can request cancellation at any time. Check separately when billing stops.',
    )
  if (
    /^(?:your )?cancellations? (?:will )?(?:takes? effect|becomes? effective|is effective) at the end of (?:the|your) current billing (?:cycle|period)$/i.test(
      x,
    )
  )
    return direct(
      cancel,
      'When cancellation takes effect',
      'Cancellation starts when the current billing period ends.',
    )
  if (
    /^(?:you (?:may not|cannot|can’t|can't) cancel (?:your |the )?(?:subscription|plan|membership)|cancellations? (?:are|is) not (?:allowed|permitted|accepted))$/i.test(
      x,
    )
  )
    return direct(cancel, 'Cancellation restriction', 'This wording says cancellation is not allowed.')
  if (
    (m = x.match(
      /^(?:you (?:may|can) return |we accept returns of )?(unused |unopened |unworn |eligible |most |all )?(items|products|goods|purchases)( in (?:their |the )?original packaging)?( may be returned| can be returned| must be returned)? within (\d{1,4} (?:business |working |calendar )?(?:days?|weeks?|months?)) (of|from|after) ((?:(?:the |your )?(?:date of )?)(?:purchase|delivery|receipt|the order|shipment|order date|purchase date|receiving (?:the|your) (?:item|order)))$/i,
    )) &&
    (m[4] || /return/i.test(x))
  ) {
    const subject = (m[1] || '') + m[2] + (m[3] || '')
    return direct(
      returns,
      'Return window',
      (m[4]?.toLowerCase().includes('must') ? 'Return ' : 'You can return ') +
        subject.toLowerCase() +
        ' within ' +
        m[5] +
        ' ' +
        m[6] +
        ' ' +
        m[7] +
        '.',
    )
  }
  if (
    (m = x.match(
      /^(?:returns (?:are )?(?:accepted|allowed|permitted)|you (?:can|may) return (?:your )?items) (only )?within (\d{1,4} (?:business |working |calendar )?(?:days?|weeks?|months?))( (?:of|from|after) (?:the )?(?:purchase|delivery|receipt|shipment)(?: date)?)?$/i,
    ))
  )
    return direct(
      returns,
      'Return window',
      'You can return items ' +
        (m[1] || '') +
        'within ' +
        m[2] +
        (m[3] || '') +
        '.' +
        (!m[3] ? ' Check when the period starts.' : ''),
    )
  if (
    (m = x.match(
      /^(?:(?:all )?(final[- ]sale|personalized|customized|custom|perishable|digital|opened|sale|clearance) (?:items|products|goods)) (?:are (?:not eligible for return|non[- ]?returnable)|cannot be returned)( or (?:exchanged|exchange))?$/i,
    ))
  )
    return direct(
      returns,
      'Return exclusions',
      'You can’t return' + (m[2] ? ' or exchange' : '') + ' ' + m[1].toLowerCase() + ' items.',
    )
  if (
    /^(?:we (?:do not|don’t|don't) accept returns|returns are not (?:accepted|allowed|permitted)|no returns(?: accepted)?)$/i.test(
      x,
    )
  )
    return direct(returns, 'No returns', 'This clause says returns are not accepted.')
  if (
    /^(?:returned )?items must be (?:unused|unopened|unworn)(?: and)? in (?:the|their) original packaging$/i.test(
      x,
    )
  )
    return direct(
      returns,
      'Item condition',
      'Keep items ' + x.match(/unused|unopened|unworn/i)![0] + ' and in their original packaging.',
    )
  if (
    /^(?:you are|the customer is|customers are) responsible for (?:the cost of )?return shipping(?: costs)?$/i.test(
      x,
    )
  )
    return direct(returns, 'Return shipping', 'You pay to send the item back.')
  if (
    (m = x.match(
      /^a (restocking|cancellation|processing) fee of (up to )?(\d{1,2}%|100%|[$€£]\d{1,5}(?:[.,]\d\d)?) (may|will) apply( to (?:opened items|late cancellations|all returns))?$/i,
    ))
  )
    return direct(
      fees,
      m[1][0].toUpperCase() + m[1].slice(1) + ' fee',
      'A ' +
        m[1] +
        ' fee ' +
        m[4] +
        ' apply' +
        (m[5] || '') +
        '. ' +
        (m[2] ? 'The maximum is ' : 'The fee is ') +
        m[3] +
        '.',
    )
  if (
    (m = x.match(
      /^(?:all )?(payments|fees|purchases|membership fees|shipping (?:costs|fees|charges)|subscription fees|deposits) are (?:strictly )?non[- ]?refundable$/i,
    ))
  )
    return direct(fees, 'Refund restriction', 'You can’t get a refund for ' + m[1].toLowerCase() + '.')
  if (
    /^(?:no refunds(?: (?:will be |are )?(?:issued|provided|given|allowed|available))?|we (?:do not|don’t|don't) (?:offer|provide|issue) refunds|refunds are not (?:available|provided|permitted|allowed))$/i.test(
      x,
    )
  )
    return direct(fees, 'No refunds', 'This clause says the seller doesn’t offer refunds.')
  if (
    (m = x.match(
      /^refunds (?:will be|are) (processed|issued) within (\d{1,3}(?:[-–]\d{1,3})? (?:business |working |calendar )?days?)( (?:of|after) (?:approval|receiving (?:the|your) (?:item|return)))?$/i,
    ))
  )
    return direct(
      fees,
      'Refund timing',
      'The seller says refunds are ' +
        m[1] +
        ' within ' +
        m[2] +
        (m[3] || '') +
        '. Check separately when the money reaches your account.',
    )
  if (
    /^we (?:may|reserve the right to) (?:change|modify|amend|update) these terms at any time without (?:prior )?notice$/i.test(
      x,
    )
  )
    return direct(
      terms,
      'Changes without notice',
      'The company says it can change the terms at any time without telling you first.',
    )
  if (
    /^all disputes (?:must|shall) be (?:resolved|settled) (?:by|through) binding arbitration$/i.test(x)
  )
    return direct(
      terms,
      'Binding arbitration',
      'The clause calls for an arbitrator to decide all disputes and says the decision is binding.',
    )
  if (
    /^by (?:using|accessing) (?:this|our|the) (?:website|site|service),? you agree to (?:these|the) terms(?: and conditions)?$/i.test(
      x,
    )
  )
    return direct(
      terms,
      'Agreeing to the terms',
      'The company treats use of its service as acceptance of these terms.',
    )
  if (
    (m = x.match(
      /^(?:das|ihr) (?:abonnement|abo) verlängert sich (nicht )?automatisch( (?:um (?:einen monat|ein jahr)|monatlich|jährlich))?$/i,
    ))
  ) {
    const period: Record<string, string> = {
      ' um einen monat': ' for one month',
      ' um ein jahr': ' for one year',
      ' monatlich': ' monthly',
      ' jährlich': ' yearly',
    }
    if (!m[1] || !m[2])
      return direct(
        renew,
        m[1] ? 'No automatic renewal' : 'Automatic renewal',
        'The subscription ' +
          (m[1] ? 'doesn’t renew' : 'renews') +
          ' automatically' +
          (period[m[2]?.toLowerCase()] || '') +
          '.',
      )
  }
  if ((m = x.match(/^die kündigungsfrist beträgt (\d{1,3}) (tage|wochen|monate)$/i)))
    return direct(
      cancel,
      'Notice period',
      'The cancellation notice period is ' +
        m[1] +
        ' ' +
        ({ tage: 'days', wochen: 'weeks', monate: 'months' } as Record<string, string>)[
          m[2].toLowerCase()
        ] +
        '. Check when it starts.',
    )
  if (/^die kosten der rücksendung tragen sie$/i.test(x))
    return direct(returns, 'Return shipping', 'You pay to send the item back.')
  return fallback(s)
}

export function isHeading(text: string) {
  const s = text.trim()
  return (
    s.length < 90 &&
    ((/^(?:§\s*)?\d+(?:\.\d+)*[.)]?\s+\p{L}[^.?!;]*$/u.test(s) &&
      s.split(/\s+/).length <= 7 &&
      !/\b(?:must|shall|are|can|will|may|within|before|after|days?|no|not|does|do|hours?|renews?|cancel|withdraw|apply|pays?|agrees?|fees?|charged|eligible|required|accepted|allowed|excluded|non[- ]?refundable|non[- ]?returnable)\b/i.test(
        s,
      )) ||
      /^(?:terms(?: (?:of service|and conditions))?|(?:automatic |auto[- ])?renewals?|cancellations?|returns?(?: (?:&|and) refunds?)?|refunds?|shipping|membership|disputes?)(?: polic(?:y|ies))?:?$/i.test(
        s,
      ))
  )
}
const unfinished =
  /\b(?:not|except|unless|if|without|only|excluding|doesn't|doesn’t|cannot|never|subject to|do not apply to)\s*[:,-]?$/i
const exception =
  /^(?:however\b|but\b|except\b|unless\b|subject to\b|this (?:does not|excludes|only applies)|different terms\b|excluding\b|provided\b|only if\b|this restriction\b|certain exclusions\b|restrictions apply\b|this applies only\b|if\b|conditions apply\b|\*)/i
export function analyze(text: string) {
  const normalized = validate(text)
  const lines = normalized.split('\n')
  const list: Finding[] = []
  const units: Citation[] = []
  lines.forEach((line, i) => {
    if (isHeading(line)) {
      units.push({ line: i + 1, start: line.indexOf(line.trim()), quote: line.trim() })
      return
    }
    let offset = 0
    for (const chunk of line.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ0-9*])/)) {
      if (!chunk.trim()) continue
      const quote = chunk.trim(),
        start = line.indexOf(quote, offset)
      offset = start + quote.length
      units.push({ line: i + 1, start, quote })
    }
  })
  let skipped = 0
  for (const [index, c] of units.entries()) {
    if (isHeading(c.quote)) continue
    const info = explain(c.quote)
    if (!info) continue
    if (list.length >= 250) {
      skipped++
      continue
    }
    let context: Citation | undefined
    const previous = units[index - 1]?.quote || '',
      next = units[index + 1]?.quote || ''
    if (
      /\b(?:examples?|hypothetical|exceptions?)\b/i.test(previous) ||
      unfinished.test(previous) ||
      exception.test(next) ||
      (/^(?:except|unless|for example|e\.g\.|only for|does not apply|if you|hypothetical|example|do not|not applicable)\b/i.test(
        previous,
      ) &&
        /[:.]\s*$/.test(previous)) ||
      /^[,;:]/.test(next)
    ) {
      context = exception.test(next) || /^[,;:]/.test(next) ? units[index + 1] : units[index - 1]
      info.review = true
      info.note = 'Read the condition on line ' + context?.line + ' before relying on this passage.'
      if (context === units[index - 1] && unfinished.test(previous)) {
        info.title = 'Incomplete context'
        info.summary =
          'The previous line may limit or reverse this statement. Read the two lines together.'
      }
    }
    list.push({ ...c, ...info, context, id: c.line + '-' + c.start, review: !!info.review })
  }
  for (const topic of topics) {
    const group = list.filter((f) => f.topic === topic)
    const mixed =
      (topic === renew &&
        group.some((f) => f.title === 'No automatic renewal') &&
        group.some((f) => ['Automatic renewal', 'Renewal and cancellation'].includes(f.title))) ||
      (topic === returns &&
        group.some((f) => f.title === 'No returns') &&
        group.some((f) => ['Return window', 'Return conditions'].includes(f.title))) ||
      (topic === cancel &&
        group.some((f) => f.title === 'Cancellation restriction') &&
        group.some((f) => f.title === 'How to cancel' || f.title === 'When to cancel')) ||
      (topic === fees &&
        group.some((f) => f.title === 'No refunds') &&
        group.some((f) => f.title === 'Refund timing'))
    const summaries = new Map<string, Set<string>>()
    for (const f of group) {
      const set = summaries.get(f.title) ?? new Set()
      set.add(f.summary)
      summaries.set(f.title, set)
    }
    for (const f of group)
      if (
        mixed ||
        (summaries.get(f.title)!.size > 1 &&
          [
            'Automatic renewal',
            'Renewal and cancellation',
            'Return window',
            'Return conditions',
            'Cancellation deadline',
            'Refund timing',
            'Notice period',
          ].includes(f.title))
      ) {
        f.review = true
        f.note = 'Related passages differ. Compare the conditions before relying on either statement.'
      }
  }
  for (const f of list) {
    for (const evidence of [f, f.context])
      if (
        evidence &&
        lines[evidence.line - 1].slice(evidence.start, evidence.start + evidence.quote.length) !==
          evidence.quote
      )
        throw Error('Source comparison failed. Review the original text.')
  }
  return { lines, findings: list, skipped }
}
