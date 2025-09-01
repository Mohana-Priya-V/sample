const express = require('express');
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const auth = require('../middleware/auth');
const { isOrganizer } = require('../middleware/auth');

const router = express.Router();

// POST /api/registrations
// Student registers for an event
router.post('/', auth, async (req, res) => {
  try {
    const { eventId, teamName, teamMembers = [], additionalInfo = {} } = req.body;

    // Only students can self-register
    if (req.user.role !== 'student') {
      return res.status(403).json({ message: 'Only students can register for events' });
    }

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (!event.isRegistrationOpen) return res.status(400).json({ message: 'Registration is closed' });
    if (event.currentParticipants >= event.maxParticipants) return res.status(400).json({ message: 'Event capacity reached' });

    const existing = await Registration.findOne({ student: req.user.id, event: eventId });
    if (existing) return res.status(400).json({ message: 'Already registered for this event' });

    const registration = await Registration.create({
      student: req.user.id,
      event: eventId,
      amount: event.registrationFee,
      teamName: teamName || '',
      teamMembers,
      additionalInfo,
    });

    // Increment participant count
    event.currentParticipants += 1;
    await event.save();

    return res.json(registration);
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/registrations/me - student's own registrations
router.get('/me', auth, async (req, res) => {
  try {
    const query = req.user.role === 'student' ? { student: req.user.id } : {};
    const regs = await Registration.find(query)
      .populate('event', 'title date venue registrationFee status')
      .populate('student', 'name email');
    return res.json(regs);
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/registrations/event/:eventId - organizer view
router.get('/event/:eventId', [auth, isOrganizer], async (req, res) => {
  try {
    const regs = await Registration.find({ event: req.params.eventId })
      .populate('student', 'name email department year phone')
      .populate('event', 'title date');
    return res.json(regs);
  } catch (err) {
    console.error(err.message);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;












