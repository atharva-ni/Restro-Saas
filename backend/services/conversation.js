const supabase = require('./supabase');
const { sendMessage, sendButtons, sendList } = require('./whatsapp');
const logger = require('./logger');

const STATES = {
  IDLE: 'IDLE',
  AWAITING_DATE: 'AWAITING_DATE',
  AWAITING_AM_PM: 'AWAITING_AM_PM',
  AWAITING_TIME_SLOT: 'AWAITING_TIME_SLOT',
  AWAITING_GUEST_COUNT: 'AWAITING_GUEST_COUNT',
};

/* ──────────────────────────────────────────────
   STATE HELPERS
────────────────────────────────────────────── */

async function getConversationState(restaurantId, phone) {
  const { data } = await supabase
    .from('conversation_states')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('phone', phone)
    .maybeSingle();

  return data;
}

async function upsertConversationState(restaurantId, phone, state, tempData = {}) {
  await supabase
    .from('conversation_states')
    .upsert(
      { restaurant_id: restaurantId, phone, state, temp_data: tempData },
      { onConflict: 'restaurant_id,phone' }
    );
}

/* ──────────────────────────────────────────────
   MENU HELPERS
────────────────────────────────────────────── */

async function getTodaysMenu(restaurantId) {
  const today = new Date().toISOString().split('T')[0];

  const { data } = await supabase
    .from('menus')
    .select('*')
    .eq('restaurant_id', restaurantId)
    .eq('date', today)
    .eq('is_active', true)
    .maybeSingle();

  return data;
}

function formatMenuMessage(menu, restaurantName) {
  if (!menu?.items?.length) {
    return `🍽️ *${restaurantName}*\n\nNo menu available for today.`;
  }

  let msg = `🍽️ *Today's Menu — ${restaurantName}*\n\n`;

  menu.items.forEach((item) => {
    msg += `• ${item.name}`;
    if (item.price) msg += ` — ₹${item.price}`;
    msg += '\n';
  });

  return msg;
}

/* ──────────────────────────────────────────────
   UTILITIES
────────────────────────────────────────────── */

function getNext3Dates() {
  const dates = [];
  const today = new Date();

  for (let i = 1; i <= 3; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);

    const iso = d.toISOString().split('T')[0];
    const display = d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });

    dates.push({ id: iso, title: display });
  }

  return dates;
}

async function showMainMenu(sendBtns, name) {
  await sendBtns(
    `👋 Welcome to *${name}*!\n\nHow can we help you today?`,
    [
      { id: 'MENU', title: 'View Menu' },
      { id: 'RESERVATION', title: 'Reservation' },
      { id: 'HUMAN', title: 'Human Rep' },
    ]
  );
}

/* ──────────────────────────────────────────────
   MAIN HANDLER
────────────────────────────────────────────── */

async function handleMessage(restaurant, from, text, contactName, buttonId) {
  const {
    id: restaurantId,
    whatsapp_phone_number_id,
    access_token,
    name,
  } = restaurant;

  const send = (msg) =>
    sendMessage(whatsapp_phone_number_id, access_token, from, msg);

  const sendBtns = (body, buttons) =>
    sendButtons(whatsapp_phone_number_id, access_token, from, body, buttons);

  const sendLst = (body, sections) =>
    sendList(whatsapp_phone_number_id, access_token, from, body, sections);

  const convo = await getConversationState(restaurantId, from);
  const currentState = convo?.state || STATES.IDLE;

  logger.info('Handling message', {
    restaurantId,
    from,
    currentState,
    buttonId,
  });

  /* ───────── GLOBAL MAIN MENU ESCAPE ───────── */

  if (buttonId === 'MAIN_MENU') {
    await upsertConversationState(restaurantId, from, STATES.IDLE);
    await showMainMenu(sendBtns, name);
    return;
  }

  /* ───────── IDLE ───────── */

  if (currentState === STATES.IDLE) {

    if (buttonId === 'MENU') {
      const menu = await getTodaysMenu(restaurantId);
      const menuText = formatMenuMessage(menu, name);
      await send(menuText);
      await showMainMenu(sendBtns, name);
      return;
    }

    if (buttonId === 'RESERVATION') {
      await upsertConversationState(restaurantId, from, STATES.AWAITING_DATE);

      const dates = getNext3Dates();

      await sendLst('📅 Select Reservation Date', [
        { title: 'Available Dates', rows: dates }
      ]);

      return;
    }

    if (buttonId === 'HUMAN') {
      await send('👤 Our team will contact you shortly.');
      await showMainMenu(sendBtns, name);
      return;
    }

    await showMainMenu(sendBtns, name);
    return;
  }

  /* ───────── DATE SELECTED ───────── */

  if (currentState === STATES.AWAITING_DATE) {

    if (!buttonId) {
      await showMainMenu(sendBtns, name);
      return;
    }

    await upsertConversationState(
      restaurantId,
      from,
      STATES.AWAITING_AM_PM,
      { date: buttonId, customer_name: contactName }
    );

    await sendBtns('🕐 Select Time Period', [
      { id: 'TIME_AM', title: 'Morning (AM)' },
      { id: 'TIME_PM', title: 'Evening (PM)' },
      { id: 'MAIN_MENU', title: 'Main Menu' },
    ]);

    return;
  }

  /* ───────── AM / PM ───────── */

  if (currentState === STATES.AWAITING_AM_PM) {

    if (buttonId !== 'TIME_AM' && buttonId !== 'TIME_PM') {
      await showMainMenu(sendBtns, name);
      return;
    }

    const isAM = buttonId === 'TIME_AM';

    await upsertConversationState(
      restaurantId,
      from,
      STATES.AWAITING_TIME_SLOT,
      convo.temp_data
    );

    await sendLst(
      isAM ? '🌅 Select Morning Slot' : '🌆 Select Evening Slot',
      [
        {
          title: 'Available Slots',
          rows: isAM
            ? [
              { id: '09:00 AM', title: '09:00 AM' },
              { id: '10:00 AM', title: '10:00 AM' },
              { id: '11:00 AM', title: '11:00 AM' },
              { id: '12:00 PM', title: '12:00 PM' },
              { id: '01:00 PM', title: '01:00 PM' },
            ]
            : [
              { id: '06:00 PM', title: '06:00 PM' },
              { id: '07:00 PM', title: '07:00 PM' },
              { id: '08:00 PM', title: '08:00 PM' },
              { id: '09:00 PM', title: '09:00 PM' },
              { id: '10:00 PM', title: '10:00 PM' },
            ],
        },
      ]
    );

    return;
  }

  /* ───────── TIME SLOT ───────── */

  if (currentState === STATES.AWAITING_TIME_SLOT) {

    if (!buttonId) {
      await showMainMenu(sendBtns, name);
      return;
    }

    await upsertConversationState(
      restaurantId,
      from,
      STATES.AWAITING_GUEST_COUNT,
      { ...convo.temp_data, time: buttonId }
    );

    await sendLst('👥 Select Number of Guests', [
      {
        title: 'Guest Count',
        rows: [
          { id: '1', title: '1 Guest' },
          { id: '2', title: '2 Guests' },
          { id: '3', title: '3 Guests' },
          { id: '4', title: '4 Guests' },
          { id: '5', title: '5 Guests' },
          { id: '6+', title: '6+ Guests' },
        ],
      },
    ]);

    return;
  }

  /* ───────── GUEST COUNT ───────── */

  if (currentState === STATES.AWAITING_GUEST_COUNT) {

    if (!buttonId) {
      await showMainMenu(sendBtns, name);
      return;
    }

    const td = convo.temp_data;

    const { data: reservation } = await supabase
      .from('reservations')
      .insert({
        restaurant_id: restaurantId,
        customer_name: td.customer_name,
        phone: from,
        date: td.date,
        time: td.time,
        party_size: buttonId,
        status: 'CONFIRMED',
      })
      .select()
      .single();

    await upsertConversationState(restaurantId, from, STATES.IDLE);

    await send(
      `✅ Reservation Confirmed!\n\n📅 ${td.date}\n🕐 ${td.time}\n👥 Guests: ${buttonId}\n🔖 Booking ID: ${reservation.id.slice(0, 8).toUpperCase()}`
    );

    await showMainMenu(sendBtns, name);
    return;
  }

  /* ───────── FALLBACK SAFETY ───────── */

  await upsertConversationState(restaurantId, from, STATES.IDLE);
  await showMainMenu(sendBtns, name);
}

module.exports = { handleMessage, STATES };