import type { Order } from "../types.ts";
import { receiptText } from "./receiptText.ts";

type ReceiptItem = string | {name:string;quantity:number;price?:number;notes?:string};
type ReadItems = (rawItems:unknown)=>ReceiptItem[];

export function buildReceiptDocument(orders:Order[],formatOption:"80mm"|"58mm",includeAddress:boolean,bulk:boolean,readItems:ReadItems,isDelivery:(order:Order)=>boolean):string {
 const widthOfText = formatOption === "58mm" ? "54mm" : "76mm";
 const printingPageSize = formatOption === "58mm" ? "58mm auto" : "80mm auto";
 const content=orders.map((order)=>{
      const formattedItems = readItems(order.items)
        .map((i) => {
          const isObj = typeof i === "object" && i !== null;
          const p = isObj && "price" in i ? (i as { price: number }).price : (Number(order.total_price) || 0);
          const q = isObj && "quantity" in i ? (i as { quantity: number }).quantity : 1;
          const n = isObj && "name" in i ? (i as { name: string }).name : String(i);
          return `
            <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
              <span>${receiptText(q)}x ${receiptText(n)}${isObj && i.notes ? `<br/><span style="white-space:pre-wrap">Instructions: ${receiptText(i.notes)}</span>` : ""}</span>
              <span>R${Number(p * q).toFixed(2)}</span>
            </div>
          `;
        })
        .join("") ||
        `<div style="display: flex; justify-content: space-between; margin-bottom: 4px;"><span>1x ${receiptText(order.product_name)}</span><span>R${Number(order.total_price || 0).toFixed(2)}</span></div>`;

      const body=`
            <div class="header">
              <h3 style="margin: 0 0 4px 0; text-transform: uppercase; font-size: 16px; letter-spacing: 1px;">LOCALEATS</h3>
              <p style="margin: 2px 0; font-size: 11px;">EATS WITH LOCAL ROOTS</p>
              <p style="margin: 4px 0 2px 0;">Order ID: #LE-${receiptText(order.id)}</p>
              <p style="margin: 2px 0;">${new Date(order.created_at).toLocaleString()}</p>
              <p style="margin: 2px 0; font-weight: bold; text-transform: uppercase;">Fulfillment: ${!isDelivery(order) ? "COLLECTION" : "DELIVERY"}</p>
            </div>
            <div class="items">
              ${formattedItems}
            </div>
            <div class="total">
              <div style="display: flex; justify-content: space-between;">
                <span>GRAND TOTAL</span>
                <span>R${Number(order.total_price || 0).toFixed(2)}</span>
              </div>
            </div>
            <div class="footer">
              <p style="margin: 2px 0; font-weight: bold;">Customer: ${receiptText(order.customer_name || "Guest")}</p>
              ${order.phone ? `<p style="margin: 2px 0;">Phone: ${receiptText(order.phone)}</p>` : ""}
              ${includeAddress && order.address ? `<p style="margin: 3px 0; font-style: italic;">Addr: ${receiptText(order.address)}, ${receiptText(order.city)}</p>` : ""}
              ${order.notes ? `<p style="margin: 5px 0; white-space: pre-wrap; font-style: italic; background: #f2f2f2; padding: 6px; border-radius: 4px;">Notes: "${receiptText(order.notes)}"</p>` : ""}
              <p style="margin: 12px 0 0 0; font-weight: bold; font-size: 12px;">THANK YOU FOR SUPPORTING LOCAL!</p>
            </div>
`;
      return bulk ? `<div class="receipt">${body}</div>` : body;
 }).join('<div class="page-break"></div>');
 return `
        <html><head>
            <title>${bulk ? `Batch Print (${orders.length} Orders)` : `Receipt #LE-${receiptText(orders[0]?.id)}`}</title>
            <style>
              @page {
                size: ${printingPageSize};
                margin: 0;
              }
              body {
                font-family: 'Courier New', Courier, monospace;
                width: ${widthOfText};
                padding: 4mm;
                font-size: 12px;
                line-height: 1.4;
                color: #000;
                background: #fff;
                margin: 0 auto;
              }
              ${bulk ? '.receipt { margin-bottom: 24px; } .page-break { page-break-after: always; border-bottom: 2px dotted #000; margin: 24px 0; }' : ''}
              .header {
                text-align: center;
                border-bottom: 1px dashed #000;
                padding-bottom: 6px;
                margin-bottom: 8px;
              }
              .items {
                margin: 8px 0;
              }
              .total {
                border-top: 1px dashed #000;
                border-bottom: 1px dashed #000;
                padding: 6px 0;
                margin-top: 8px;
                font-weight: bold;
                font-size: 13px;
              }
              .footer {
                text-align: center;
                margin-top: 12px;
                font-size: 11px;
                padding-top: 6px;
              }
              @media print {
                body {
                  width: ${widthOfText};
                  padding: 2mm;
                  margin: 0;
                }
              }
            </style>
          </head><body>${content}</body></html>`;
}

/** A sandboxed print document must never execute scripts or retain failed iframes. */
export function printReceiptDocument(markup:string,page:Document=document):void {
 const iframe=page.createElement("iframe");
 iframe.setAttribute("sandbox","allow-same-origin allow-modals");
 Object.assign(iframe.style,{position:"absolute",width:"0px",height:"0px",border:"none"});
 try {
  page.body.appendChild(iframe);
  const doc=iframe.contentWindow?.document||iframe.contentDocument;
  if(!doc)throw Error("Interactive printing is not available in full sandbox.");
  doc.write(markup);
  doc.close();
  setTimeout(()=>{
   try{iframe.contentWindow?.focus();iframe.contentWindow?.print();}
   catch(error){console.error("Direct printing failed inside sandbox iframe:",error);}
   finally{setTimeout(()=>iframe.remove(),1200);}
  },150);
 } catch(error){iframe.remove();throw error;}
}
