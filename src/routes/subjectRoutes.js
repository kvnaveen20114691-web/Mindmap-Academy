const express = require('express');
const subjectController = require('../controllers/subjectController');
const authMiddleware = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.get('/public', subjectController.getPublicSubjects);

router.use(authMiddleware);

router.get('/', subjectController.getSubjects);
router.get('/:id', validateObjectIdParam('id'), subjectController.getSubjectById);
router.post('/', authorizeRoles('teacher', 'admin'), subjectController.createSubject);
router.put('/:id', validateObjectIdParam('id'), authorizeRoles('teacher', 'admin'), subjectController.updateSubject);
router.delete('/:id', validateObjectIdParam('id'), authorizeRoles('teacher', 'admin'), subjectController.deleteSubject);

module.exports = router;
