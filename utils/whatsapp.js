const generateWhatsAppMessage = (order, items, address, customer) => {
  const itemsList = items.map(item =>
    `• ${item.product_name} (Size: ${item.size || 'N/A'}) x${item.quantity} — NU ${Number(item.total).toLocaleString()}`
  ).join('\n');

  const message = `
🛍️ *NEW ORDER — ZANNAT*
━━━━━━━━━━━━━━━━━━━━━

📋 *Order ID:* #${order.order_id}
📅 *Date:* ${new Date(order.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}

👤 *Customer:* ${customer.name}
📞 *Phone:* ${customer.phone || address.phone}
📧 *Email:* ${customer.email}

📍 *Delivery Address:*
${address.name}
${address.address_line1}${address.address_line2 ? ', ' + address.address_line2 : ''}
${address.city}${address.state ? ', ' + address.state : ''} ${address.pincode || ''}
${address.country}

📦 *Items:*
${itemsList}

━━━━━━━━━━━━━━━━━━━━━
💰 *Subtotal:* NU ${Number(order.subtotal).toLocaleString()}
🏷️ *Discount:* -NU ${Number(order.discount).toLocaleString()}
🚚 *Shipping:* NU ${Number(order.shipping).toLocaleString()}
━━━━━━━━━━━━━━━━━━━━━
💵 *TOTAL:* *NU ${Number(order.total).toLocaleString()}*

💳 *Payment:* ${order.payment_method === 'cod' ? 'Cash On Delivery' : order.payment_method === 'bank_transfer' ? 'Bank Transfer' : 'Online Payment'}

📌 *Status:* ${order.order_status.toUpperCase()}
`.trim();

  return message;
};

const getWhatsAppUrl = (phone, message) => {
  const encodedMessage = encodeURIComponent(message);
  return `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodedMessage}`;
};

module.exports = { generateWhatsAppMessage, getWhatsAppUrl };
