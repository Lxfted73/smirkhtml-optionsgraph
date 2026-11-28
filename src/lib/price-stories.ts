export type Tale = "mill" | "stock";
export type LeverName = "spot" | "vol" | "days" | "rate" | "div";

export function taleText(tale: Tale, full: boolean, band: { low: string; high: string } | null): string {
  const fee = band
    ? `A manager said that fee should land between ${band.low} and ${band.high}. Move the levers that are not held until it does. The manager is made up.`
    : "The case is off, so nothing is pulling the levers back. The ATM call is the fee at the numbers where you set them.";
  if (tale === "mill") return full ? millFull(fee) : millShort(fee);
  return full ? stockFull(fee) : stockShort(fee);
}

function millShort(fee: string): string {
  return `A feed mill already sold the feed at a fixed price and still has to buy the corn. A call is the fee for the right to buy corn later. ${fee} Dragging spot here does not mean corn rallied after the call was bought. The strike is redrawn at the money, so you are pricing a new call.`;
}

function stockShort(fee: string): string {
  return `A buyer wants the right to purchase a stock later, near the price the market already expects. The call is the fee for that right, paid now whether or not they use it. ${fee} Dragging the stock price here does not show an old call going in the money. The strike is redrawn at the money.`;
}

function millFull(fee: string): string {
  return `A feed mill turns corn into animal feed and has already promised farms a price. It has not bought all the corn yet. If corn rises before the mill buys it, the feed price is stuck and the mill pays the difference.

The mill can buy a call. The call is not the corn. It is the right to buy corn later at a strike written into the contract. The mill pays a fee now, called the premium. If corn stays flat or falls, the mill buys corn in the market and lets the call expire. The fee is gone, like an insurance premium when nothing burned. If corn rises through that strike, the mill uses the call and the corn cost stops rising.

That story is what happens after the call is bought, when the strike is already fixed. This screen is the moment before, when the mill is asking what the fee should be. The call on the screen is struck at the forward, so the strike moves whenever the forward moves. ${fee}`;
}

function stockFull(fee: string): string {
  return `Someone wants shares later and does not want to pay up if the stock runs. They buy a call. A call is the right to buy the stock at a strike written today. They pay a fee now. If the stock never rises through that strike, they buy in the market and the fee is spent. If it does rise, they use the call and their purchase price stops at the strike.

That is the life of a call after the strike is fixed. This screen is the quote, before anyone has bought it. The strike is redrawn at the forward whenever you move a lever that moves the forward. You are not watching an old call go in the money. You are asking what a new at-the-money call costs. ${fee}`;
}

export function leverWhy(tale: Tale, lever: LeverName, value: string, held: boolean, heldByCase: boolean): string {
  const lock = !held
    ? ""
    : heldByCase
      ? " This case is holding the lever, so it will not move."
      : " You are holding it, so it stays here while you move the others.";
  return (tale === "mill" ? millLever(lever, value) : stockLever(lever, value)) + lock;
}

function millLever(lever: LeverName, value: string): string {
  if (lever === "spot") {
    return `Corn is quoted at ${value}. The strike moves with it, because this call is kept at the money. A higher quote does not mean the mill's old call got lucky. It means the corn being insured is a bigger pile of dollars, so the fee is larger.`;
  }
  if (lever === "vol") {
    return `Expected movement is ${value}. The mill only uses the call if corn rises. A wilder market makes that rise more plausible, so the fee goes up. A calmer market makes it less plausible, so the fee goes down. The fall in corn does not hurt the same way, because the mill can let the call expire.`;
  }
  if (lever === "days") {
    return `The call lasts ${value}. More days means more time for corn to make a large move, so the fee rises. Fewer days means the protection covers a shorter wait, so the fee falls.`;
  }
  if (lever === "rate") {
    return `Borrowing is ${value}. A higher rate lifts the forward, and the discount pulls the fee back down by about the same amount. On a call struck at the forward those two cancel, so this lever barely moves the number.`;
  }
  return `The yield is ${value}. Whoever holds the corn collects that yield, so the forward is lower. A higher yield makes this at-the-money call cheaper. A lower yield makes it more expensive.`;
}

function stockLever(lever: LeverName, value: string): string {
  if (lever === "spot") {
    return `The stock is ${value}. The strike is redrawn at the forward, so you are not sliding an old call into the money. You are pricing a new at-the-money call on a more or less expensive stock. More dollars of stock means a larger fee.`;
  }
  if (lever === "vol") {
    return `Expected movement is ${value}. The call owner only uses the right if the stock rises. More expected movement makes that rise more plausible, so the fee rises. Less movement makes it cheaper. A drop does not hurt the owner the same way, because they can walk away.`;
  }
  if (lever === "days") {
    return `The call lasts ${value}. More time means more chance of a large move before expiry, so the fee rises. Less time means the insurance covers a shorter window, so the fee falls.`;
  }
  if (lever === "rate") {
    return `The interest rate is ${value}. It lifts the forward, and discounting pulls the fee back down. For a call struck at the forward those cancel, so the fee barely changes. If the strike were fixed and the stock then rallied, the rate would matter more. That is not this lever.`;
  }
  return `The dividend yield is ${value}. Dividends leave the stock, so the forward is lower. A higher yield makes the at-the-money call cheaper. A lower yield makes it more expensive.`;
}
