<?php

declare(strict_types=1);

namespace App\Models;

use App\Core\Database;

class RoleModel
{
    /**
     * Get all roles.
     */
    public function getAllRoles(): array
    {
        $sql = "
            SELECT role_id, role_name, module, description
            FROM roles
            ORDER BY module ASC, role_id ASC
        ";
        
        return Database::fetchAll($sql);
    }
}
