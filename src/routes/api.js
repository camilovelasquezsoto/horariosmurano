/**
 * RUTAS DE LA API
 * 
 * Este archivo centraliza todas las rutas de la aplicación, conectando
 * los endpoints HTTP con sus respectivos controladores.
 */

const express = require('express');
const router = express.Router();

// Importación de controladores y middleware de autenticación
const authController = require('../controllers/authController');
const dataController = require('../controllers/dataController');
const trainingController = require('../controllers/trainingController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const financeController = require('../controllers/financeController');
const summerSchoolController = require('../controllers/summerSchoolController');

/**
 * --- RUTAS DE AUTENTICACIÓN ---
 */
router.post('/register', authController.register);
router.post('/login', authController.login);

/**
 * --- RUTAS DE GIMNASIOS ---
 */
router.get('/gyms', dataController.getAllGyms);
router.post('/gyms', requireAdmin, dataController.createGym);
router.put('/gyms/:id', requireAdmin, dataController.updateGym);
router.delete('/gyms/:id', requireAdmin, dataController.deleteGym);

/**
 * --- RUTAS DE CATEGORÍAS ---
 */
router.get('/categories', dataController.getAllCategories);
router.post('/categories', requireAdmin, dataController.createCategory);
router.put('/categories/:id', requireAdmin, dataController.updateCategory);
router.delete('/categories/:id', requireAdmin, dataController.deleteCategory);

/**
 * --- RUTAS DE ENTRENADORES ---
 */
router.get('/trainers', dataController.getAllTrainers);
router.delete('/trainers/:name', requireAdmin, dataController.unlinkTrainer);

/**
 * --- RUTAS DE ENTRENAMIENTOS (HORARIOS) ---
 */
router.get('/trainings/all', trainingController.getAllTrainings);
router.post('/trainings', requireAdmin, trainingController.createTraining);
router.delete('/trainings/:id', requireAdmin, trainingController.deleteTraining);
router.get('/trainings/by-gym/:id', trainingController.getTrainingsByGym);
router.get('/trainings/by-cat/:id', trainingController.getTrainingsByCategory);
router.get('/trainings/by-trainer/:name', trainingController.getTrainingsByTrainer);

/**
 * --- RUTAS DE FAVORITOS ---
 */
router.post('/toggle-favorite', requireAuth, trainingController.toggleFavorite);
router.post('/favorites/category', requireAuth, trainingController.saveCategoryFavorites);
router.get('/favorites/:user_id', requireAuth, trainingController.getFavoritesByUser);

/**
 * --- RUTAS DE FINANZAS Y PLAN DE GASTOS (SOLO ADMINISTRADORES) ---
 */
router.get('/finance/month/:period', requireAdmin, financeController.getMonthFinance);
router.put('/finance/month/:period', requireAdmin, financeController.updateMonthConfig);

router.post('/finance/month/:period/salaries', requireAdmin, financeController.createSalary);
router.put('/finance/salaries/:id', requireAdmin, financeController.updateSalary);
router.delete('/finance/salaries/:id', requireAdmin, financeController.deleteSalary);

router.post('/finance/month/:period/expenses', requireAdmin, financeController.createExpense);
router.put('/finance/expenses/:id', requireAdmin, financeController.updateExpense);
router.delete('/finance/expenses/:id', requireAdmin, financeController.deleteExpense);

router.post('/finance/month/:period/extras', requireAdmin, financeController.createExtra);
router.put('/finance/extras/:id', requireAdmin, financeController.updateExtra);
router.delete('/finance/extras/:id', requireAdmin, financeController.deleteExtra);

router.get('/finance/year-plan', requireAdmin, financeController.getYearPlan);
router.post('/finance/year-plan/apply', requireAdmin, financeController.applyToRestOfYear);

/**
 * --- RUTAS DE ESCUELA DE VERANO (INSCRIPCIÓN PÚBLICA + GESTIÓN ADMIN + XLSX) ---
 */
router.post('/summer-school/register', summerSchoolController.register);
router.get('/summer-school/registrations', requireAdmin, summerSchoolController.getRegistrations);
router.get('/summer-school/registrations/:id/receipt', requireAdmin, summerSchoolController.getReceipt);
router.get('/summer-school/registrations/:id/receipt/view', summerSchoolController.viewReceiptPublic);
router.put('/summer-school/registrations/:id', requireAdmin, summerSchoolController.updateRegistration);
router.delete('/summer-school/registrations/:id', requireAdmin, summerSchoolController.deleteRegistration);
router.get('/summer-school/export', requireAdmin, summerSchoolController.exportExcel);

module.exports = router;
