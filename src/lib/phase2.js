export const PAYMENT_LABELS={PAYMENT_INITIATED:'Awaiting payment',QR_GENERATED:'Awaiting payment',AWAITING_PAYMENT:'Awaiting payment',SCREENSHOT_UPLOADED:'Screenshot uploaded',OCR_PASSED:'OCR passed · unverified',OCR_FAILED:'OCR mismatch',PAID_PENDING_AUDIT:'Pending audit',DRIVER_CONFIRMED:'Driver reported receipt · pending audit',VERIFIED_PAID:'Verified paid',PAYMENT_MISMATCH:'Payment mismatch',PAYMENT_EXPIRED:'QR expired · reconciliation available',REFUND_PENDING:'Refund pending',REFUNDED:'Refunded',MANUAL_REVIEW_REQUIRED:'Manual review'};
export function exportCsv(filename,headers,rows){
 const cell=value=>{let s=String(value??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const blob=new Blob(['\uFEFF'+[headers,...rows].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
