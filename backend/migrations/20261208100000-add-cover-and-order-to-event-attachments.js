'use strict';

/**
 * Event media: marks one image as the event's cover and keeps the files
 * in the order the admin arranged them.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('event_attachments', 'is_cover', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
    await queryInterface.addColumn('event_attachments', 'sort_order', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('event_attachments', 'sort_order');
    await queryInterface.removeColumn('event_attachments', 'is_cover');
  },
};
