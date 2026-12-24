// Subscription plans. Each plan is one monthly Stripe price; the markets decide what the plan opens in the app.
const NORDIC=['no','se','dk','fi','is','ngm','senok','seeur','ngmeur']
export const PLANS={
 basis:{price:process.env.STRIPE_PRICE_BASIS||'price_1UqCyu1dUUf2xfAhqwFsMgvb',amount:9900,markets:['no']},
 premium:{price:process.env.STRIPE_PRICE_ID||process.env.STRIPE_TEST_PRICE||'price_1Un3Ns1dUUf2xfAhOMGGbw4A',amount:19900,markets:NORDIC},
 ultra:{price:process.env.STRIPE_PRICE_ULTRA||'price_1UqCzB1dUUf2xfAhmkFjxYo2',amount:39900,markets:[...NORDIC,'us']}
}
// The best plan among a customer's active subscriptions.
export function planFor(subscriptions){
 const ids=new Set((subscriptions||[]).flatMap(s=>(s.items?.data||[]).map(i=>i.price?.id)))
 return ['ultra','premium','basis'].find(p=>ids.has(PLANS[p].price))||null
}
export const planAllows=(plan,market)=>!!plan&&PLANS[plan].markets.includes(market)
