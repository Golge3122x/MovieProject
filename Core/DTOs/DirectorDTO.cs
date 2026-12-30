using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.DTOs
{
    public class DirectorDTO
    {
        public int DirectorID { get; set; }
        public string FullName { get; set; } = string.Empty;
        public DateTime? BirthDate { get; set; }
        public string? Biography { get; set; }
        public string? PhotoPath { get; set; }

    }
}
