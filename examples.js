/* Worked examples. ALL DATA BELOW IS MADE UP ("example data"). No real salon, client or report. */
var FEELEAK_EXAMPLES = [
 {
  "id": "ex1",
  "title": "Example 1: mostly new clients (tab-separated, fee shown as a rate)",
  "blurb": "Made-up numbers. A small studio where most deal bookings really are new clients. Discount entered: 25%.",
  "discount": 25,
  "report": "Date\tCustomer\tAppt Status\tItem Sold\tService Provider\tRevenue\tFee\nDec 1, 2026 10:00 AM\tExample Alder\tNew\tHaircut\tProvider One\t$60.00\t20% New Customer\nDec 1, 2026 1:30 PM\tExample Birch\tNew\tColor\tProvider One\t$120.00\t20% New Customer\nDec 2, 2026 11:00 AM\tExample Cedar\tReturning\tHaircut\tProvider Two\t$60.00\t5% Existing Customer\nDec 3, 2026 3:00 PM\tExample Alder\tReturning\tBlowout\tProvider One\t$45.00\t--\nDec 4, 2026 2:00 PM\tExample Dogwood\tNew\tFacial\tProvider Two\t$90.00\t20% New Customer\nDec 5, 2026 4:30 PM\tExample Elm\tNew\tHaircut\tProvider One\t$60.00\t20% New Customer\nTotal\t\t\t\t\t$435.00\t",
  "clients": ""
 },
 {
  "id": "ex2",
  "title": "Example 2: deals mostly used by returning clients (CSV, fee shown as dollars)",
  "blurb": "Made-up numbers. Mostly returning clients booking through a deal. Discount entered: 20%.",
  "discount": 20,
  "report": "Date,Customer,Appt Status,Item Sold,Service Provider,Revenue,Fee\n\"Dec 1, 2026 9:00 AM\",Example Fir,Returning,Manicure,Provider One,$40.00,$2.00\n\"Dec 2, 2026 10:00 AM\",Example Grove,Returning,Pedicure,Provider One,$60.00,$3.00\n\"Dec 3, 2026 12:00 PM\",Example Hazel,Returning,Manicure,Provider Two,$40.00,$2.00\n\"Dec 4, 2026 9:30 AM\",Example Fir,Returning,Manicure,Provider One,$40.00,$2.00\n\"Dec 5, 2026 1:00 PM\",Example Ivy,New,Manicure,Provider Two,$40.00,$8.00\n\"Dec 6, 2026 11:00 AM\",Example Juniper,Returning,Package,Provider One,$300.00,$15.00\n\"Dec 7, 2026 2:00 PM\",Example Ivy,Returning,Color,Provider Two,\"$1,100.00\",--\nTotal,,,,,\"$1,620.00\",",
  "clients": ""
 },
 {
  "id": "ex3",
  "title": "Example 3: possible misbilled new-customer fees (with a client list)",
  "blurb": "Made-up numbers and made-up names. Two rows charged 20% match the pasted client list, and one 20% row is marked Returning. Discount entered: 30%.",
  "discount": 30,
  "report": "Date\tCustomer\tAppt Status\tItem Sold\tService Provider\tRevenue\tFee\nDec 1, 2026 10:00 AM\tExample Larch\tNew\tHaircut\tProvider One\t$70.00\t20% New Customer\nDec 2, 2026 11:30 AM\tExample Maple\tNew\tColor\tProvider One\t$140.00\t20% New Customer\nDec 3, 2026 3:00 PM\tExample Nutmeg\tNew\tHaircut\tProvider Two\t$70.00\t20% New Customer\nDec 4, 2026 1:00 PM\tExample Oak\tReturning\tHaircut\tProvider Two\t$70.00\t20% New Customer\nDec 5, 2026 5:00 PM\tExample Pine\tReturning\tHaircut\tProvider One\t$70.00\t5% Existing Customer\nDec 6, 2026 10:00 AM\tExample Maple\tReturning\tGloss\tProvider One\t$35.00\t--",
  "clients": "Example Larch\nNutmeg, Example\nExample Pine\nExample Quince"
 }
];
if (typeof window !== "undefined") window.FEELEAK_EXAMPLES = FEELEAK_EXAMPLES;
if (typeof module !== "undefined" && module.exports) module.exports = FEELEAK_EXAMPLES;
